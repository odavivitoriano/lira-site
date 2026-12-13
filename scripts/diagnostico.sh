echo "== DNS"; getent hosts pacificadores.org www.pacificadores.org; dig +short pacificadores.org A pacificadores.org NS 2>/dev/null
echo "== HTTP corpo"; curl -s -m 20 -D - http://pacificadores.org/paci27-lira/ | head -30
echo "== HTTP raiz"; curl -s -m 20 -D - http://pacificadores.org/ | head -20
echo "== HTTPS erro"; curl -sv -m 20 -o /dev/null https://pacificadores.org/paci27-lira/ 2>&1 | grep -E "subject|issuer|expire|SSL|error|Connected" | head
echo "== certificado"; echo | timeout 10 openssl s_client -connect pacificadores.org:443 -servername pacificadores.org 2>/dev/null | openssl x509 -noout -subject -issuer -dates
echo "== www"; curl -s -m 20 -o /dev/null -w '%{http_code} %{redirect_url}\n' https://www.pacificadores.org/
echo "== RDAP (registro do domínio)"; curl -s -m 20 -L https://rdap.org/domain/pacificadores.org | python3 -c "
import json,sys
d=json.load(sys.stdin)
print('status:', d.get('status'))
for e in d.get('events',[]): print(e.get('eventAction'), e.get('eventDate'))
print('ns:', [n.get('ldhName') for n in d.get('nameservers',[])])
for ent in d.get('entities',[]):
  if 'registrar' in ent.get('roles',[]):
    v=ent.get('vcardArray',[None,[]])[1]; print('registrar:', [x[3] for x in v if x[0]=='fn'])
"
