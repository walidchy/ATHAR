# Source Rights, Security & Privacy Policy

## 1. Source Rights States

Every knowledge source in `sources` carries an explicit rights status enforced by backend policy:

| Status | Embed/View | Transcript | AI Processing / RAG | Model Training |
|---|---|---|---|---|
| `EMBED_ONLY` | Yes | No | No | No |
| `AUTHORIZED_TRANSCRIPT` | Yes | Yes | Retrieve only | No |
| `AUTHORIZED_PROCESSING` | Yes | Yes | Yes | No |
| `AUTHORIZED_TRAINING` | Yes | Yes | Yes | Yes (with review) |
| `PUBLIC_DOMAIN` | Yes | Yes | Yes | Yes |
| `REVIEW_REQUIRED` | Admin only | No | No | No |
| `RESTRICTED` | No | No | No | No |

## 2. Moroccan Data Protection (Law 09-08) Awareness

ATHAR collects only essential data for authentication, learning progress, and saved projects. Planned and implemented privacy controls include:
- Transparent AI processing disclosures
- Personal data export (`GET /api/v1/users/me/export`)
- Account deletion (`DELETE /api/v1/users/me`)
- Zero use of private learner or artisan data for model training without explicit opt-in consent

> Note: Legal compliance review by qualified counsel is required before public production launch.

## 3. Physical Safety Policy

ATHAR workshops simulate **geometry, planning, measurement, and simplified assembly only**. They do not simulate or certify hazardous power tool operation (table saws, routers, chisels under force) or structural load engineering.
