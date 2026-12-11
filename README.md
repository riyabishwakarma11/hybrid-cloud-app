# Hybrid Cloud CI/CD Project (React + Docker + Jenkins)

A self-hosted hybrid cloud deployment pipeline built **without** GitHub Actions or direct PaaS deployment tools (such as Vercel or Firebase).

## Project Structure

- `app/` — React (Vite) status dashboard displaying live `CLOUD_ENV`, `HYPERVISOR`, `SERVER_NAME`, `DEPLOYED_AT`, and a `/health` endpoint check.
- `Dockerfile` & `docker/` — Multi-stage Docker build (Node build $\rightarrow$ Nginx runtime) with dynamic runtime injection of `/env-config.js` and a `/health` JSON endpoint.
- `Jenkinsfile` — Parameterized Jenkins CI/CD pipeline with user inputs for `DEPLOY_TARGET` (`private`, `public`, `hybrid`), `HYPERVISOR` (`docker-local`, `virtualbox`, `hyper-v`, `aws-ec2`, `multi-hypervisor`), and `ALLOWED_PORTS`.
- `firewall/rules.conf` — Editable firewall rule definitions used across private VM (`ufw`) and public cloud (AWS EC2 Security Groups).

## Local Development (React App)

```powershell
cd app
npm install
npm run dev
```

## Roadmap

1. **Commit #1 (Current):** React dashboard, multi-stage Dockerfile, Jenkinsfile parameters, and editable firewall rules config.
2. **Next:** Install Docker Desktop + Jenkins (`localhost:8080`) and test local `private` container deployment.
3. **Private Cloud Hypervisor:** Add VirtualBox / Hyper-V VM + `ufw` firewall automation (and optional Kubernetes).
4. **Public Cloud:** Add AWS EC2 (with editable Security Group) + AWS Lambda health monitor.
5. **Hybrid & Multi-Hypervisor:** Wire end-to-end deployment across multiple hypervisors from a single Jenkins run.
