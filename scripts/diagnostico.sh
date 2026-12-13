echo "== DNS"; getent hosts pacificadores.org www.pacificadores.org; dig +short pacificadores.org A pacificadores.org NS 2>/dev/null
echo "== HTTP corpo"; curl -s -m 20 -D - http://pacificadores.org/paci27-lira/ | head -30
echo "== HTTP raiz"; curl -s -m 20 -D - http://pacificadores.org/ | head -20
echo "== HTTPS erro"; curl -sv -m 20 -o /dev/null https://pacificadores.org/paci27-lira/ 2>&1 | grep -E "subject|issuer|expire|SSL|error|Connected" | head
echo "== certificado"; echo | timeout 10 openssl s_client -connect pacificadores.org:443 -servername pacificadores.org 2>/dev/null | openssl x509 -noout -subject -issuer -dates
echo "== www"; curl -s -m 20 -o /dev/null -w '%{http_code} %{redirect_url}\n' https://www.pacificadores.org/
