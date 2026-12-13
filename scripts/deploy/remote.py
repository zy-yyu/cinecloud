import os
import sys
import paramiko

host = os.environ.get("SSH_HOST", "")
user = os.environ.get("SSH_USER", "root")
password = os.environ.get("SSH_PASS", "")

command = sys.argv[1] if len(sys.argv) > 1 else "uname -a"
timeout = int(os.environ.get("SSH_CMD_TIMEOUT", "300"))

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect(
    host,
    username=user,
    password=password,
    timeout=20,
    banner_timeout=20,
    auth_timeout=20,
    look_for_keys=False,
    allow_agent=False,
)

stdin, stdout, stderr = client.exec_command(command, timeout=timeout)
out = stdout.read().decode("utf-8", "replace")
err = stderr.read().decode("utf-8", "replace")
code = stdout.channel.recv_exit_status()

if out:
    print(out.rstrip())
if err:
    print("[stderr]")
    print(err.rstrip())
print("[exit] " + str(code))
client.close()
