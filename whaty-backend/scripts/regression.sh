#!/usr/bin/env bash
# Full 0->11 regression test. Requires backend on :4000 + local MongoDB.
B=http://localhost:4000/api
TS=$(date +%s)
pass=0; fail=0
gv(){ python -c "import sys,json;d=json.load(sys.stdin);print(d.get('$1','') if isinstance(d,dict) else '')" 2>/dev/null; }
code(){ curl -s -m 8 -o /dev/null -w '%{http_code}' "$@"; }
chk(){ if [[ "$2" == *"$3"* ]]; then echo "  PASS  $1"; pass=$((pass+1)); else echo "  FAIL  $1 (got '$2' want '$3')"; fail=$((fail+1)); fi; }

echo "== P1 Auth =="
REG=$(curl -s -m 8 -X POST $B/auth/register -H 'Content-Type: application/json' -d "{\"organizationName\":\"Reg $TS\",\"name\":\"Admin\",\"email\":\"reg$TS@t.com\",\"password\":\"Passw0rd!\"}")
TOK=$(echo "$REG" | gv accessToken); RTOK=$(echo "$REG" | gv refreshToken)
A="-H Authorization:Bearer $TOK"
chk "register" "${TOK:0:3}" "eyJ"
ORG=$(curl -s -m 8 $B/users/me -H "Authorization: Bearer $TOK" | python -c "import sys,json;print(json.load(sys.stdin)['organization']['id'])" 2>/dev/null)
chk "users/me" "${#ORG}" "24"
FRESH_RTOK=$(curl -s -m 8 -X POST $B/auth/login -H 'Content-Type: application/json' -d "{\"email\":\"reg$TS@t.com\",\"password\":\"Passw0rd!\"}" | gv refreshToken)
chk "login" "${FRESH_RTOK:0:3}" "eyJ"
chk "refresh" "$(code -X POST $B/auth/refresh -H 'Content-Type: application/json' -d "{\"refreshToken\":\"$FRESH_RTOK\"}")" "200"
chk "rbac: no-token /users/team" "$(code $B/users/team)" "401"

echo "== P2 WABA + webhook + window =="
PHONE="RG$TS"
MONGODB_URI="mongodb://localhost:27017/whaty_dev" bun scripts/seed-waba.ts "$ORG" "$PHONE" >/dev/null 2>&1
chk "waba status" "$(code $B/waba/status -H "Authorization: Bearer $TOK")" "200"
WH="{\"object\":\"whatsapp_business_account\",\"entry\":[{\"changes\":[{\"value\":{\"metadata\":{\"phone_number_id\":\"$PHONE\"},\"contacts\":[{\"profile\":{\"name\":\"Reg Lead\"},\"wa_id\":\"15551110000\"}],\"messages\":[{\"from\":\"15551110000\",\"id\":\"wamid.$PHONE.1\",\"timestamp\":\"$TS\",\"type\":\"text\",\"text\":{\"body\":\"pricing please\"}}]}}]}]}"
chk "webhook inbound" "$(code -X POST $B/webhooks/whatsapp -H 'Content-Type: application/json' -d "$WH")" "200"
sleep 1
CONVS=$(curl -s -m 8 $B/conversations -H "Authorization: Bearer $TOK")
CID=$(echo "$CONVS" | python -c "import sys,json;print(json.load(sys.stdin)[0]['id'])" 2>/dev/null)
chk "conversation created" "${#CID}" "24"

echo "== P3 Inbox =="
chk "list conversations" "$(code $B/conversations -H "Authorization: Bearer $TOK")" "200"
chk "get messages" "$(code $B/conversations/$CID/messages -H "Authorization: Bearer $TOK")" "200"
chk "patch conversation (label+status)" "$(code -X PATCH $B/conversations/$CID -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d '{"labels":["vip"],"status":"PENDING"}')" "200"
chk "mark read" "$(code -X POST $B/conversations/$CID/read -H "Authorization: Bearer $TOK")" "200"
chk "add note" "$(code -X POST $B/conversations/$CID/notes -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d '{"body":"called back"}')" "201"

echo "== P4 Contacts / Phonebook =="
PBID=$(curl -s -m 8 -X POST $B/phonebooks -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d '{"name":"Leads"}' | gv id)
chk "create phonebook" "${#PBID}" "24"
NCID=$(curl -s -m 8 -X POST $B/contacts -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d '{"waPhone":"971500000200","name":"Bob","tags":["t1"],"attributes":{"Var1":"x"}}' | gv id)
chk "create contact" "${#NCID}" "24"
chk "list contacts" "$(code "$B/contacts" -H "Authorization: Bearer $TOK")" "200"
chk "bulk optout" "$(code -X POST $B/contacts/bulk -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d "{\"contactIds\":[\"$NCID\"],\"action\":\"optOut\"}")" "200"
chk "csv export" "$(code "$B/contacts/export" -H "Authorization: Bearer $TOK")" "200"

echo "== P5 Templates + Campaigns =="
TID=$(curl -s -m 8 -X POST $B/templates -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d '{"name":"welcome_'$TS'","category":"MARKETING","language":"en_US","body":"Hello {{1}}"}' | gv id)
chk "create template" "${#TID}" "24"
chk "list templates" "$(code $B/templates -H "Authorization: Bearer $TOK")" "200"
BID=$(curl -s -m 8 -X POST $B/broadcasts -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d "{\"name\":\"camp$TS\",\"templateId\":\"$TID\",\"phonebookId\":\"$PBID\",\"variableMapping\":[\"text:there\"]}" | gv id)
chk "create broadcast" "${#BID}" "24"
chk "broadcast list" "$(code $B/broadcasts -H "Authorization: Bearer $TOK")" "200"

echo "== P6 Chatbots =="
chk "bot templates" "$(code $B/chatbots/templates -H "Authorization: Bearer $TOK")" "200"
chk "create bot" "$(code -X POST $B/chatbots -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d '{"name":"Bot","nodes":[],"edges":[]}')" "201"
chk "simulate" "$(code -X POST $B/chatbots/simulate -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d '{"bot":{"nodes":[{"id":"t","type":"trigger","position":{"x":0,"y":0},"data":{}}],"edges":[]},"inputs":["hi"]}')" "200"

echo "== P7 Agents + Routing + Rules =="
chk "agents summary" "$(code $B/agents/summary -H "Authorization: Bearer $TOK")" "200"
chk "create agent" "$(code -X POST $B/agents -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d "{\"name\":\"Ann\",\"email\":\"ann$TS@t.com\",\"password\":\"Passw0rd!\",\"role\":\"AGENT\"}")" "201"
chk "routing update" "$(code -X PUT $B/routing -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d '{"enabled":true,"strategy":"round_robin"}')" "200"
RID=$(curl -s -m 8 -X POST $B/automation-rules -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d '{"name":"tag","trigger":{"type":"inbound_keyword","keywords":["pricing"]},"actions":[{"type":"add_tag","tag":"hot"}]}' | gv id)
chk "create rule" "${#RID}" "24"
# fire the rule via a new inbound
WH2="${WH/wamid.$PHONE.1/wamid.$PHONE.2}"
curl -s -m 8 -o /dev/null -X POST $B/webhooks/whatsapp -H 'Content-Type: application/json' -d "$WH2"; sleep 1
RUNC=$(curl -s -m 8 $B/automation-rules -H "Authorization: Bearer $TOK" | python -c "import sys,json;print(json.load(sys.stdin)[0]['runCount'])" 2>/dev/null)
chk "rule engine fired (runCount>0)" "$([ "${RUNC:-0}" -gt 0 ] && echo yes || echo no)" "yes"

echo "== P8 Analytics + Billing + Settings =="
chk "analytics overview" "$(code $B/analytics/overview -H "Authorization: Bearer $TOK")" "200"
chk "billing get" "$(code $B/billing -H "Authorization: Bearer $TOK")" "200"
chk "change plan" "$(code -X POST $B/billing/plan -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d '{"planId":"growth"}')" "200"
chk "settings update" "$(code -X PUT $B/settings -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d '{"industry":"Retail"}')" "200"

echo "== P9 API keys + Public API + Integrations =="
KEY=$(curl -s -m 8 -X POST $B/api-keys -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d '{"name":"CI Key"}' | gv key)
chk "create api key" "${KEY:0:3}" "wk_"
chk "public /me (key auth)" "$(code $B/public/v1/me -H "X-API-Key: $KEY")" "200"
chk "public create contact" "$(code -X POST $B/public/v1/contacts -H "X-API-Key: $KEY" -H 'Content-Type: application/json' -d '{"waPhone":"971500000201","name":"API"}')" "201"
chk "public bad-key 401" "$(code $B/public/v1/me -H 'X-API-Key: nope')" "401"
chk "connect integration" "$(code -X POST $B/integrations -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d '{"type":"webhook","config":{"url":"https://x.com/h"}}')" "201"

echo "== P10 Catalog + Orders =="
PID=$(curl -s -m 8 -X POST $B/products -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d '{"retailerId":"SKU'$TS'","name":"Widget","price":99}' | gv id)
chk "create product" "${#PID}" "24"
chk "list products" "$(code $B/products -H "Authorization: Bearer $TOK")" "200"
chk "create order" "$(code -X POST $B/orders -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d "{\"contactId\":\"$NCID\",\"items\":[{\"retailerId\":\"SKU$TS\",\"name\":\"Widget\",\"quantity\":1,\"price\":99}]}")" "201"
chk "catalog stats" "$(code $B/catalog/stats -H "Authorization: Bearer $TOK")" "200"
# inbound whatsapp order
WHO="{\"object\":\"whatsapp_business_account\",\"entry\":[{\"changes\":[{\"value\":{\"metadata\":{\"phone_number_id\":\"$PHONE\"},\"contacts\":[{\"profile\":{\"name\":\"OB\"},\"wa_id\":\"15551110000\"}],\"messages\":[{\"from\":\"15551110000\",\"id\":\"wamid.$PHONE.ord\",\"timestamp\":\"$TS\",\"type\":\"order\",\"order\":{\"product_items\":[{\"product_retailer_id\":\"SKU$TS\",\"quantity\":2,\"item_price\":99,\"currency\":\"AED\"}]}}]}}]}]}"
curl -s -m 8 -o /dev/null -X POST $B/webhooks/whatsapp -H 'Content-Type: application/json' -d "$WHO"; sleep 1
WAORD=$(curl -s -m 8 $B/orders -H "Authorization: Bearer $TOK" | python -c "import sys,json;print(sum(1 for o in json.load(sys.stdin) if o['source']=='whatsapp'))" 2>/dev/null)
chk "inbound whatsapp order created" "$([ "${WAORD:-0}" -gt 0 ] && echo yes || echo no)" "yes"

echo "== P11 Flows + Clinic + Conversational + Protection =="
FID=$(curl -s -m 8 -X POST $B/flows -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d '{"name":"Booking","flowJson":{"version":"5.0"}}' | gv id)
chk "create flow" "${#FID}" "24"
chk "submit flow" "$(code -X POST $B/flows/$FID/submit -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d '{"data":{"name":"Sam","date":"2026-08-01"}}')" "201"
chk "list submissions" "$(code $B/flow-submissions -H "Authorization: Bearer $TOK")" "200"
DID=$(curl -s -m 8 -X POST $B/clinic/doctors -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d '{"name":"Dr House","specialty":"GP"}' | gv id)
chk "create doctor" "${#DID}" "24"
chk "create appointment" "$(code -X POST $B/clinic/appointments -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d "{\"contactId\":\"$NCID\",\"doctorId\":\"$DID\",\"scheduledAt\":\"2026-08-01T10:00:00.000Z\"}")" "201"
chk "clinic overview" "$(code $B/clinic/overview -H "Authorization: Bearer $TOK")" "200"
chk "update conversational" "$(code -X PUT $B/settings/conversational -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d '{"iceBreakers":["Book now","See prices"],"greeting":"Hi!"}')" "200"
chk "update protection" "$(code -X PUT $B/settings/protection -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -d '{"enabled":true,"minDelaySeconds":3}')" "200"

echo ""
echo "==================================="
echo "  RESULT: $pass passed, $fail failed"
echo "==================================="
