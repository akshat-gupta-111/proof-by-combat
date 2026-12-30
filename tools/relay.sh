#!/bin/bash
# A relay (TURN server) on a small Azure machine, for players whose router or mobile network blocks direct connections.
# Optional: without it, those players see "could not reach each other" and everybody else plays as usual.
#
#   bash tools/relay.sh up      creates the machine. THIS COSTS MONEY OR STUDENT CREDIT for as long as it exists.
#   bash tools/relay.sh down    deletes it again (Azure asks first)
#
# Fights stay encrypted between the two browsers; the relay cannot read them. The secret is kept in ~/.pbc-relay, never here.
set -euo pipefail
GROUP=proof-by-combat-relay PLACE=${PLACE:-centralindia} SIZE=${SIZE:-Standard_B1s} KEY=$HOME/.pbc-relay
if [ "${1:-}" = down ]; then az group delete -n $GROUP; exit; fi
[ "${1:-}" = up ] || { sed -n 2,9p "$0"; exit 1; }
umask 077; [ -s "$KEY" ] || openssl rand -hex 32 > "$KEY"; INIT=$(mktemp); trap 'rm -f "$INIT"' EXIT
cat > "$INIT" <<YAML
#cloud-config
package_update: true
package_upgrade: true
packages: [coturn, unattended-upgrades]
runcmd:
  - |
    OUT=\$(curl -s -4 https://ifconfig.me); IN=\$(hostname -I | cut -d' ' -f1)
    install -m 640 -g turnserver /dev/null /etc/turnserver.conf
    cat > /etc/turnserver.conf <<CONF
    listening-port=3478
    external-ip=\$OUT/\$IN
    min-port=49160
    max-port=49400
    realm=qed.akshatcodes.me
    use-auth-secret
    static-auth-secret=$(cat "$KEY")
    fingerprint
    no-cli
    no-tls
    no-dtls
    no-multicast-peers
    # a fight needs about 10 KB a second for each player; nobody can use this as a free tunnel
    user-quota=20
    total-quota=200
    max-bps=40000
    # never relay into private networks or Azure's own services
    denied-peer-ip=0.0.0.0-0.255.255.255
    denied-peer-ip=10.0.0.0-10.255.255.255
    denied-peer-ip=100.64.0.0-100.127.255.255
    denied-peer-ip=127.0.0.0-127.255.255.255
    denied-peer-ip=168.63.129.16-168.63.129.16
    denied-peer-ip=169.254.0.0-169.254.255.255
    denied-peer-ip=172.16.0.0-172.31.255.255
    denied-peer-ip=192.168.0.0-192.168.255.255
    allowed-peer-ip=\$IN
    CONF
    sed -i 's/^#*TURNSERVER_ENABLED=.*/TURNSERVER_ENABLED=1/' /etc/default/coturn
    systemctl enable coturn; systemctl restart coturn
YAML
az group create -n $GROUP -l "$PLACE" -o none
# no port 22: nobody signs in to this machine. To change it, delete it and make a new one.
az vm create -g $GROUP -n relay --image Ubuntu2404 --size "$SIZE" --admin-username relay --generate-ssh-keys --nsg-rule NONE --public-ip-sku Standard --os-disk-size-gb 30 --storage-sku StandardSSD_LRS --custom-data "$INIT" -o none
NSG=$(az network nsg list -g $GROUP --query '[0].name' -o tsv)
az network nsg rule create -g $GROUP --nsg-name "$NSG" -n turn --priority 100 --protocol '*' --destination-port-ranges 3478 -o none
az network nsg rule create -g $GROUP --nsg-name "$NSG" -n turn-relay --priority 110 --protocol Udp --destination-port-ranges 49160-49400 -o none
echo "Ready in about three minutes. In Vercel, set these and deploy again:"
echo "  TURN_HOST=$(az vm show -d -g $GROUP -n relay --query publicIps -o tsv)"
echo "  TURN_SECRET=   (the line in $KEY)"
