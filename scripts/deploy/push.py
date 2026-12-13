import os
import sys
import paramiko

host = os.environ.get("SSH_HOST", "")
user = os.environ.get("SSH_USER", "root")
password = os.environ.get("SSH_PASS", "")

local_path = sys.argv[1]
remote_path = sys.argv[2]

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect(host, username=user, password=password, timeout=20, look_for_keys=False, allow_agent=False)

sftp = client.open_sftp()

# 逐级创建远端目录
parts = remote_path.strip("/").split("/")[:-1]
current = ""
for part in parts:
    current += "/" + part
    try:
        sftp.stat(current)
    except IOError:
        sftp.mkdir(current)

# 脚本类文件统一转成 LF：Windows 的 CRLF 会让 bash 报
# "set: pipefail: invalid option name" 之类的怪错误
if remote_path.endswith(".sh"):
    with open(local_path, "r", encoding="utf-8", newline="") as fh:
        content = fh.read().replace("\r\n", "\n")
    with sftp.open(remote_path, "w") as remote:
        remote.write(content)
    print("uploaded (LF normalized) %s -> %s" % (local_path, remote_path))
else:
    sftp.put(local_path, remote_path)

size = sftp.stat(remote_path).st_size
print("size: %d bytes" % size)
sftp.close()
client.close()
