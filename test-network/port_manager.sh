#!/bin/bash

# ============================================================================
# Blocinfra Port Manager v5.0 - Multi-Network Support
# ============================================================================
# Changes:
#   1. External ports in compose 'ports:' section (left side of X:Y)
#   2. localhost:PORT in scripts (host-to-container connections)
#   3. localhost-PORT- in certificate filenames
#   4. Network name in compose files
#   5. Container names (prefix with network name)
#   6. Sets COMPOSE_PROJECT_NAME in network.sh (handles volume prefixing automatically)
#   7. Updates clearContainers to only affect this network's containers
#   8. Updates volume removal command in network.sh
#
# v5.0 Changes:
#   - Removed manual volume name prefixing - let COMPOSE_PROJECT_NAME handle it
#   - This avoids double-prefixing issues (e.g., blocinfra_blocinfra_orderer)
# v4.2 Fixes:
#   - Added COMPOSE_PROJECT_NAME export to network.sh
# v4.1 Fixes:
#   - Fixed awk pattern bug that prevented volume definitions from being updated
#
# This allows multiple Fabric networks to run simultaneously!
# ============================================================================

# set -e  # Disabled - grep returns non-zero on no match which causes early exit

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SCRIPT_NAME="$(basename "${BASH_SOURCE[0]}")"

# Default values
OLD_NETWORK="fabric_test"
NEW_NETWORK=""
START_PORT=20000
COMPOSE_ONLY=false

# Original Fabric ports and their descriptions
declare -A PORTS=(
    [3000]="Grafana"
    [5984]="CouchDB Org1"
    [7050]="Orderer Listen"
    [7051]="Peer0.Org1 Listen"
    [7052]="Peer0.Org1 Chaincode"
    [7053]="Orderer Admin"
    [7054]="CA Org1"
    [7055]="Orderer2 Admin"
    [7057]="Orderer3 Admin"
    [7059]="Orderer4 Admin"
    [7984]="CouchDB Org2"
    [8054]="CA Org2"
    [8080]="cAdvisor"
    [9051]="Peer0.Org2 Listen"
    [9052]="Peer0.Org2 Chaincode"
    [9054]="CA Orderer"
    [9090]="Prometheus"
    [9100]="Node Exporter"
    [9443]="Orderer Operations"
    [9444]="Peer0.Org1 Operations"
    [9445]="Peer0.Org2 Operations"
    [9984]="CouchDB Org3"
    [11051]="Peer0.Org3 Listen"
    [11052]="Peer0.Org3 Chaincode"
    [11054]="CA Org3"
    [17054]="CA Org1 Operations"
    [18054]="CA Org2 Operations"
    [19054]="CA Orderer Operations"
)

# Container names that need to be prefixed
CONTAINERS=(
    "orderer.example.com"
    "orderer2.example.com"
    "orderer3.example.com"
    "orderer4.example.com"
    "peer0.org1.example.com"
    "peer0.org2.example.com"
    "peer0.org3.example.com"
    "ca_org1"
    "ca_org2"
    "ca_org3"
    "ca_orderer"
    "couchdb0"
    "couchdb1"
    "couchdb2"
    "couchdb3"
    "cli"
)

# Volume names that need to be prefixed
VOLUMES=(
    "orderer.example.com"
    "orderer2.example.com"
    "orderer3.example.com"
    "orderer4.example.com"
    "peer0.org1.example.com"
    "peer0.org2.example.com"
    "peer0.org3.example.com"
)

declare -A PORT_MAP

# Check if port is available
check_port() {
    local port=$1
    ! ss -tuln 2>/dev/null | grep -q ":${port} " && \
    ! netstat -tuln 2>/dev/null | grep -q ":${port} "
}

# Build port mappings
build_mappings() {
    echo -e "${BLUE}Building port mappings from ${START_PORT}...${NC}"
    local next=$START_PORT

    for orig in $(echo "${!PORTS[@]}" | tr ' ' '\n' | sort -n); do
        while ! check_port $next; do
            ((next++))
        done
        PORT_MAP[$orig]=$next
        ((next++))
    done
    echo -e "${GREEN}Created ${#PORT_MAP[@]} port mappings${NC}"
}

# Create backup
create_backup() {
    local backup_dir="$SCRIPT_DIR/.port_backup_$(date +%Y%m%d_%H%M%S)"
    echo -e "${YELLOW}Creating backup: ${backup_dir}${NC}"
    mkdir -p "$backup_dir"

    # Backup compose files
    find "$SCRIPT_DIR" -name "*.yaml" -o -name "*.yml" | grep -E "(compose|docker)" | while read f; do
        local rel="${f#$SCRIPT_DIR/}"
        mkdir -p "$backup_dir/$(dirname "$rel")"
        cp "$f" "$backup_dir/$rel"
    done

    # Backup shell scripts
    find "$SCRIPT_DIR" -name "*.sh" ! -name "$SCRIPT_NAME" | while read f; do
        local rel="${f#$SCRIPT_DIR/}"
        mkdir -p "$backup_dir/$(dirname "$rel")"
        cp "$f" "$backup_dir/$rel"
    done

    echo "$backup_dir"
}

# Update compose file - ports, network name, container names, volume names
# Uses sed -i directly to preserve file permissions
update_compose() {
    local file="$1"
    [[ ! -f "$file" ]] && return
    [[ "$file" == *"$SCRIPT_NAME"* ]] && return

    local changed=0

    # Update ports
    for orig in "${!PORT_MAP[@]}"; do
        local new=${PORT_MAP[$orig]}
        # Match: - "ORIG:xxx" or - ORIG:xxx (only change left/external port)
        if grep -qE "^[[:space:]]*-[[:space:]]*[\"']?${orig}:" "$file"; then
            sed -i -E "s/^([[:space:]]*-[[:space:]]*[\"']?)${orig}:([0-9]+)/\1${new}:\2/g" "$file"
            changed=1
        fi
    done

    # Update network name
    if [[ -n "$NEW_NETWORK" ]] && grep -q "name: ${OLD_NETWORK}" "$file"; then
        sed -i "s/name: ${OLD_NETWORK}/name: ${NEW_NETWORK}/g" "$file"
        changed=1
    fi

    # Update container names - add network prefix
    if [[ -n "$NEW_NETWORK" ]]; then
        for container in "${CONTAINERS[@]}"; do
            # Escape dots for regex
            local container_escaped="${container//./\\.}"
            # Match container_name: xxx (with or without quotes)
            if grep -qE "container_name:[[:space:]]*[\"']?${container_escaped}[\"']?[[:space:]]*$" "$file"; then
                sed -i -E "s/(container_name:[[:space:]]*)([\"']?)${container_escaped}([\"']?[[:space:]]*)$/\1\2${NEW_NETWORK}_${container}\3/g" "$file"
                changed=1
            fi
        done
    fi

    # NOTE: We do NOT modify volume names in the YAML files.
    # Volume prefixing is handled automatically by docker-compose using COMPOSE_PROJECT_NAME.
    # This is set in network.sh by the update_network_sh function.

    [[ $changed -eq 1 ]] && echo -e "  ${GREEN}Updated:${NC} ${file#$SCRIPT_DIR/}"
}

# Update shell script - localhost:PORT, localhost-PORT-, and container references
# Uses sed -i directly to preserve file permissions
update_script() {
    local file="$1"
    [[ ! -f "$file" ]] && return
    [[ "$file" == *"$SCRIPT_NAME"* ]] && return

    local changed=0

    # Update localhost:PORT patterns
    for orig in "${!PORT_MAP[@]}"; do
        local new=${PORT_MAP[$orig]}
        # Pattern 1: localhost:PORT (URL connections)
        if grep -q "localhost:${orig}" "$file"; then
            sed -i "s/localhost:${orig}/localhost:${new}/g" "$file"
            changed=1
        fi
        # Pattern 2: localhost-PORT- (certificate filenames like localhost-7054-ca-org1.pem)
        if grep -q "localhost-${orig}-" "$file"; then
            sed -i "s/localhost-${orig}-/localhost-${new}-/g" "$file"
            changed=1
        fi
    done

    # Update container name references in scripts
    if [[ -n "$NEW_NETWORK" ]]; then
        for container in "${CONTAINERS[@]}"; do
            # Update docker exec/logs/etc commands that reference container names
            # Be careful to only match container names, not hostnames
            if grep -qE "(docker|CONTAINER_CLI).*[[:space:]]${container}([[:space:]]|\$)" "$file"; then
                sed -i -E "s/([[:space:]])${container}([[:space:]]|\$)/\1${NEW_NETWORK}_${container}\2/g" "$file"
                changed=1
            fi
        done
    fi

    [[ $changed -eq 1 ]] && echo -e "  ${GREEN}Updated:${NC} ${file#$SCRIPT_DIR/}"
}

# Update network.sh clearContainers function to only affect this network's containers
update_network_sh() {
    local file="$SCRIPT_DIR/network.sh"
    [[ ! -f "$file" ]] && return

    if [[ -n "$NEW_NETWORK" ]]; then
        # Add COMPOSE_PROJECT_NAME export near the top of the script (after the shebang and initial comments)
        # This ensures docker-compose uses our network name as the project name
        if ! grep -q "COMPOSE_PROJECT_NAME=" "$file"; then
            # Insert after the "export VERBOSE=false" line or near the top exports
            if grep -q "export VERBOSE=false" "$file"; then
                sed -i "/export VERBOSE=false/a export COMPOSE_PROJECT_NAME=${NEW_NETWORK}" "$file"
            else
                # Fallback: insert after FABRIC_CFG_PATH export
                sed -i "/export FABRIC_CFG_PATH/a export COMPOSE_PROJECT_NAME=${NEW_NETWORK}" "$file"
            fi
            echo -e "  ${GREEN}Updated:${NC} network.sh (added COMPOSE_PROJECT_NAME=${NEW_NETWORK})"
        fi

        # Update clearContainers to filter by network-prefixed container names
        if grep -q 'label=service=hyperledger-fabric' "$file"; then
            # Add network name filter to container removal
            sed -i "s/filter label=service=hyperledger-fabric/filter name=${NEW_NETWORK}_/g" "$file"
            echo -e "  ${GREEN}Updated:${NC} network.sh (clearContainers now filters by ${NEW_NETWORK}_)"
        fi

        # Update the dev-peer filter to also include network prefix
        if grep -q "filter name='dev-peer" "$file"; then
            sed -i "s/filter name='dev-peer/filter name='${NEW_NETWORK}_dev-peer/g" "$file"
        fi

        # Update volume removal command - change docker_ prefix to new network prefix
        # This line: ${CONTAINER_CLI} volume rm docker_orderer.example.com docker_peer0.org1.example.com docker_peer0.org2.example.com
        if grep -q 'volume rm docker_orderer\.example\.com' "$file"; then
            sed -i "s/volume rm docker_/volume rm ${NEW_NETWORK}_/g" "$file"
            echo -e "  ${GREEN}Updated:${NC} network.sh (volume removal now uses ${NEW_NETWORK}_ prefix)"
        fi

        # Also handle case where it might already have a different prefix (for re-runs)
        # Match pattern: volume rm SOMETHING_orderer.example.com
        if grep -qE 'volume rm [a-zA-Z0-9_]+_orderer\.example\.com' "$file"; then
            sed -i -E "s/volume rm [a-zA-Z0-9_]+_orderer\.example\.com [a-zA-Z0-9_]+_peer0\.org1\.example\.com [a-zA-Z0-9_]+_peer0\.org2\.example\.com/volume rm ${NEW_NETWORK}_orderer.example.com ${NEW_NETWORK}_peer0.org1.example.com ${NEW_NETWORK}_peer0.org2.example.com/g" "$file"
        fi
    fi
}

# Print summary table
print_summary() {
    echo ""
    echo -e "${BLUE}╔══════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${BLUE}║              PORT & CONTAINER MAPPING SUMMARY                ║${NC}"
    echo -e "${BLUE}╠═══════════════════════════════════════════════════════════════╣${NC}"
    echo -e "${BLUE}║${NC} Network: ${OLD_NETWORK} -> ${GREEN}${NEW_NETWORK}${NC}"
    echo -e "${BLUE}╠═══════════════════════════════╦═══════════╦═══════════╦═════╣${NC}"
    printf "${BLUE}║${NC} %-29s ${BLUE}║${NC} %-9s ${BLUE}║${NC} %-9s ${BLUE}║${NC} %-3s ${BLUE}║${NC}\n" "Service" "Old Port" "New Port" "OK"
    echo -e "${BLUE}╠═══════════════════════════════╬═══════════╬═══════════╬═════╣${NC}"

    for orig in $(echo "${!PORT_MAP[@]}" | tr ' ' '\n' | sort -n); do
        local new=${PORT_MAP[$orig]}
        local desc="${PORTS[$orig]}"
        printf "${BLUE}║${NC} %-29s ${BLUE}║${NC} %-9s ${BLUE}║${NC} %-9s ${BLUE}║${NC} ${GREEN}%-3s${NC} ${BLUE}║${NC}\n" \
            "$desc" "$orig" "$new" "✓"
    done

    echo -e "${BLUE}╠═══════════════════════════════╩═══════════╩═══════════╩═════╣${NC}"
    echo -e "${BLUE}║${NC} Container Prefix: ${GREEN}${NEW_NETWORK}_${NC}"
    echo -e "${BLUE}║${NC} COMPOSE_PROJECT_NAME: ${GREEN}${NEW_NETWORK}${NC}"
    echo -e "${BLUE}╚══════════════════════════════════════════════════════════════╝${NC}"
}

# Usage
usage() {
    cat << EOF
Usage: $0 -n NETWORK_NAME [OPTIONS]

OPTIONS:
    -n, --network NAME      New network name (required)
    -s, --start-port PORT   Starting port (default: 20000)
    -c, --compose-only      Only update compose files (WARNING: scripts won't work)
    -r, --restore           Restore from backup
    -h, --help              Show help

EXAMPLES:
    $0 -n blocinfra
    $0 -n blocinfra -s 25000
    $0 -r

This script allows multiple Fabric networks to run simultaneously by:
  - Changing external ports to avoid conflicts
  - Prefixing container names with network name
  - Prefixing volume names with network name
  - Updating clearContainers to only affect this network
EOF
}

# Restore function
restore() {
    local backups=($(ls -d "$SCRIPT_DIR"/.port_backup_* 2>/dev/null | sort -r))

    if [[ ${#backups[@]} -eq 0 ]]; then
        echo -e "${RED}No backups found${NC}"
        exit 1
    fi

    echo "Available backups:"
    for i in "${!backups[@]}"; do
        echo "  $((i+1)). ${backups[$i]##*/}"
    done

    read -p "Select (1-${#backups[@]}): " sel
    local backup="${backups[$((sel-1))]}"

    echo -e "${YELLOW}Restoring from ${backup}...${NC}"
    cp -r "$backup"/* "$SCRIPT_DIR/"
    echo -e "${GREEN}Restore complete${NC}"
}

# Main
main() {
    while [[ $# -gt 0 ]]; do
        case $1 in
            -n|--network) NEW_NETWORK="$2"; shift 2 ;;
            -s|--start-port) START_PORT="$2"; shift 2 ;;
            -c|--compose-only) COMPOSE_ONLY=true; shift ;;
            -r|--restore) restore; exit 0 ;;
            -h|--help) usage; exit 0 ;;
            *) echo "Unknown: $1"; usage; exit 1 ;;
        esac
    done

    if [[ -z "$NEW_NETWORK" ]]; then
        echo -e "${RED}Network name required (-n)${NC}"
        usage
        exit 1
    fi

    echo -e "${BLUE}============================================${NC}"
    echo -e "${BLUE}   Blocinfra Port Manager v5.0${NC}"
    echo -e "${BLUE}   Multi-Network Support${NC}"
    echo -e "${BLUE}============================================${NC}"
    echo ""

    build_mappings
    create_backup

    echo ""
    echo -e "${YELLOW}Updating compose files (ports, containers, volumes)...${NC}"
    while IFS= read -r f; do
        update_compose "$f"
    done < <(find "$SCRIPT_DIR" -type f \( -name "*.yaml" -o -name "*.yml" \) ! -path "*/.port_backup_*" | grep -E "(compose|docker)")

    if [[ "$COMPOSE_ONLY" == "false" ]]; then
        echo ""
        echo -e "${YELLOW}Updating shell scripts...${NC}"
        while IFS= read -r f; do
            update_script "$f"
        done < <(find "$SCRIPT_DIR" -type f -name "*.sh" ! -path "*/.port_backup_*")

        echo ""
        echo -e "${YELLOW}Updating network.sh clearContainers...${NC}"
        update_network_sh
    else
        echo ""
        echo -e "${RED}WARNING: --compose-only used. Scripts still reference old values!${NC}"
        echo -e "${RED}         The network may not work correctly.${NC}"
    fi

    print_summary

    echo ""
    echo -e "${GREEN}Done! To restore: $0 -r${NC}"
    echo -e "${YELLOW}Note: Run './network.sh down' before starting with new configuration${NC}"
}

main "$@"
