# Certificate Renewal Runbook

## Purpose
Procedures for renewing and managing TLS certificates for the ClearCompliance APGMS platform.

## Certificate Inventory

| Certificate | Purpose | Provider | Validity | Auto-Renew |
|-------------|---------|----------|----------|------------|
| api.clearcompliance.example.com | API Gateway TLS | Let's Encrypt / CA | 90 days (LE) or 1 year | Yes (LE) / Manual |
| app.clearcompliance.example.com | Webapp TLS | Let's Encrypt / CA | 90 days (LE) or 1 year | Yes (LE) / Manual |
| *.clearcompliance.example.com | Wildcard (if applicable) | CA | 1 year | Manual |
| Internal CA (if applicable) | Internal service TLS | Self-managed | Varies | Manual |

## Let's Encrypt (Automatic Renewal)

### Traefik (Docker)

Traefik handles Let's Encrypt certificates automatically:

```yaml
# docker-compose.yml (already configured)
traefik:
  command:
    - "--certificatesresolvers.letsencrypt.acme.email=admin@clearcompliance.example.com"
    - "--certificatesresolvers.letsencrypt.acme.storage=/letsencrypt/acme.json"
    - "--certificatesresolvers.letsencrypt.acme.httpchallenge.entrypoint=web"
```

Certificates renew automatically 30 days before expiry.

### cert-manager (Kubernetes)

```yaml
# ClusterIssuer for Let's Encrypt
apiVersion: cert-manager.io/v1
kind: ClusterIssuer
metadata:
  name: letsencrypt-prod
spec:
  acme:
    server: https://acme-v02.api.letsencrypt.org/directory
    email: admin@clearcompliance.example.com
    privateKeySecretRef:
      name: letsencrypt-prod
    solvers:
      - http01:
          ingress:
            class: nginx
```

Check cert-manager status:
```bash
kubectl get certificates -n clearcompliance
kubectl describe certificate clearcompliance-tls -n clearcompliance
```

## Manual Certificate Renewal

### Step 1: Generate CSR

```bash
openssl req -new -newkey rsa:2048 -nodes \
  -keyout clearcompliance.key \
  -out clearcompliance.csr \
  -subj "/C=AU/ST=NSW/L=Sydney/O=ClearCompliance Pty Ltd/CN=api.clearcompliance.example.com"
```

### Step 2: Submit to CA

Submit the CSR to your Certificate Authority and complete domain validation.

### Step 3: Install New Certificate

**Docker:**
```bash
# Replace certificate files
cp new-cert.crt /path/to/certs/server.crt
cp new-cert.key /path/to/certs/server.key

# Restart proxy
docker-compose restart traefik
```

**Kubernetes:**
```bash
# Update TLS secret
kubectl create secret tls clearcompliance-tls \
  --cert=new-cert.crt \
  --key=new-cert.key \
  -n clearcompliance \
  --dry-run=client -o yaml | kubectl apply -f -

# Restart ingress controller to pick up new cert
kubectl rollout restart deployment/ingress-nginx-controller -n ingress-nginx
```

### Step 4: Verify

```bash
# Check certificate expiry
echo | openssl s_client -connect api.clearcompliance.example.com:443 2>/dev/null | \
  openssl x509 -noout -dates

# Verify certificate chain
echo | openssl s_client -connect api.clearcompliance.example.com:443 -showcerts 2>/dev/null | \
  openssl x509 -noout -issuer -subject
```

## Monitoring and Alerts

### Check Certificate Expiry

```bash
# Check days until expiry
EXPIRY=$(echo | openssl s_client -connect api.clearcompliance.example.com:443 2>/dev/null | \
  openssl x509 -noout -enddate | cut -d= -f2)
EXPIRY_EPOCH=$(date -d "$EXPIRY" +%s)
NOW_EPOCH=$(date +%s)
DAYS_LEFT=$(( (EXPIRY_EPOCH - NOW_EPOCH) / 86400 ))
echo "Certificate expires in $DAYS_LEFT days"
```

### Alert Thresholds

| Days to Expiry | Action |
|----------------|--------|
| 30 days | Informational alert — renewal process should initiate |
| 14 days | Warning alert — Operations Lead notified |
| 7 days | Critical alert — CISO notified; emergency renewal |
| 0 days | Certificate expired — immediate service disruption |

## Troubleshooting

| Issue | Resolution |
|-------|-----------|
| Let's Encrypt rate limit | Wait 1 hour; check rate limit status at letsencrypt.org |
| Domain validation failure | Verify DNS records; check HTTP-01 challenge path accessible |
| Certificate chain incomplete | Include intermediate certificates in bundle |
| Client trust errors | Verify CA is in client trust store; check SNI configuration |
| cert-manager not renewing | Check `kubectl describe certificate`; verify ClusterIssuer is ready |

## Pre-Renewal Checklist

- [ ] Identify certificates approaching expiry (< 30 days)
- [ ] Verify domain ownership and DNS configuration
- [ ] Confirm renewal process (automatic or manual)
- [ ] Test in staging before production renewal
- [ ] Schedule maintenance window if manual renewal required

## Post-Renewal Verification

- [ ] Certificate valid and not expired
- [ ] Full certificate chain present
- [ ] HSTS header still active
- [ ] No mixed content warnings
- [ ] API health check passing over HTTPS
- [ ] Audit log entry recorded for certificate change

---
*Runbook version 1.0 — ClearCompliance APGMS*
