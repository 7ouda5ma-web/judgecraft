/*
 * jcrun — the judge's process launcher.
 *
 * Usage: jcrun <memory_kb> <cpu_seconds> <program> [args...]
 *
 * Applies hard resource limits, drops the ability to gain privileges, installs a
 * seccomp filter that refuses every socket syscall, drops root to the unprivileged
 * "nobody" account so the code cannot read the application database or any other
 * file only its owner may read, then execs the program in place so signals and
 * exit codes reach the judge unchanged.
 */
#define _GNU_SOURCE
#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <stddef.h>
#include <sys/prctl.h>
#include <grp.h>
#include <pwd.h>
#include <sys/resource.h>
#include <sys/syscall.h>
#include <linux/audit.h>
#include <linux/filter.h>
#include <linux/seccomp.h>

#define DENY_SYSCALL(nr)                                                                     \
    BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, (nr), 0, 1),                                         \
    BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_ERRNO | (EPERM & SECCOMP_RET_DATA))

static int set_limit(int resource, rlim_t value) {
    struct rlimit limit;
    limit.rlim_cur = value;
    limit.rlim_max = value;
    return setrlimit(resource, &limit);
}

int main(int argc, char **argv) {
    if (argc < 4) {
        fprintf(stderr, "usage: jcrun <memory_kb> <cpu_seconds> <program> [args...]\n");
        return 2;
    }

    unsigned long memory_kb = strtoul(argv[1], NULL, 10);
    unsigned long cpu_seconds = strtoul(argv[2], NULL, 10);
    if (memory_kb < 16384) memory_kb = 16384;
    if (cpu_seconds < 1) cpu_seconds = 1;

    set_limit(RLIMIT_AS, (rlim_t)memory_kb * 1024);
    set_limit(RLIMIT_CPU, (rlim_t)cpu_seconds);
    set_limit(RLIMIT_NOFILE, 64);
    set_limit(RLIMIT_FSIZE, 8UL * 1024 * 1024);
    set_limit(RLIMIT_CORE, 0);

    if (prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0) != 0) {
        perror("jcrun: no_new_privs");
        return 3;
    }

    struct sock_filter filter[] = {
        BPF_STMT(BPF_LD | BPF_W | BPF_ABS, offsetof(struct seccomp_data, arch)),
        BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, AUDIT_ARCH_X86_64, 1, 0),
        BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_ALLOW),
        BPF_STMT(BPF_LD | BPF_W | BPF_ABS, offsetof(struct seccomp_data, nr)),
        DENY_SYSCALL(__NR_socket),
        DENY_SYSCALL(__NR_connect),
        DENY_SYSCALL(__NR_accept),
        DENY_SYSCALL(__NR_accept4),
        DENY_SYSCALL(__NR_bind),
        DENY_SYSCALL(__NR_listen),
        DENY_SYSCALL(__NR_socketpair),
        DENY_SYSCALL(__NR_sendto),
        DENY_SYSCALL(__NR_recvfrom),
        DENY_SYSCALL(__NR_sendmsg),
        DENY_SYSCALL(__NR_recvmsg),
        DENY_SYSCALL(__NR_sendmmsg),
        DENY_SYSCALL(__NR_recvmmsg),
        DENY_SYSCALL(__NR_ptrace),
        DENY_SYSCALL(__NR_process_vm_readv),
        DENY_SYSCALL(__NR_process_vm_writev),
        BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_ALLOW),
    };

    struct sock_fprog program;
    program.len = (unsigned short)(sizeof(filter) / sizeof(filter[0]));
    program.filter = filter;

    if (prctl(PR_SET_SECCOMP, SECCOMP_MODE_FILTER, &program) != 0) {
        perror("jcrun: seccomp");
        return 4;
    }

    /* Drop root: the judge process owns /data, the child must not. If the drop
       cannot be made, refuse to run rather than execute with more rights. */
    if (geteuid() == 0) {
        struct passwd *nobody = getpwnam("nobody");
        uid_t target_uid = nobody ? nobody->pw_uid : 65534;
        gid_t target_gid = nobody ? nobody->pw_gid : 65534;
        if (setgroups(0, NULL) != 0 || setgid(target_gid) != 0 || setuid(target_uid) != 0) {
            perror("jcrun: drop privileges");
            return 5;
        }
        if (geteuid() == 0 || getuid() == 0) {
            fprintf(stderr, "jcrun: still root after the privilege drop\n");
            return 6;
        }
    }

    execvp(argv[3], &argv[3]);
    perror("jcrun: exec");
    return 127;
}
