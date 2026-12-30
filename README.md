# daywell

A responsive daily planner prototype with task tracking, habit check-ins, mood notes, a focus timer, and a Daywell Plus pricing preview.

## Plans

The free focus timer is limited to five minutes. The Plus offer is a preview (KSh 499/month); paid access is not activated in this static prototype.

## Run locally

Open `index.html` in a browser, or serve the folder with:

```sh
python3 -m http.server 4173
```

## Before accepting payments

The current app is a static prototype: it does not process payments, verify subscriptions, unlock Plus features, or send emails. Do not accept real payments until a server-side billing integration can verify purchases and grant access.

For a worldwide launch, use a billing provider that supports international cards, plus a Kenya merchant M-Pesa account for local mobile payments. The current card price is an approximate USD equivalent; configure local currencies and tax rules with your provider. Add verified hosted checkout URLs in `PAYMENT_LINKS` in `app.js` only after subscription verification and a post-payment experience are implemented. The public site must not contain a personal M-Pesa number or secret API keys.

Email notifications also need a server-side email provider and an opt-in email collection flow. No email address is currently collected or sent.

The site is a Progressive Web App (PWA). On supported browsers, use **Install app**; otherwise, choose **Add to Home screen** from the browser menu. `daywell-qr.svg` links to the GitHub Pages URL. Run `python3 scripts/generate_qr.py` to recreate it if the site URL changes.

## GitHub Pages

The workflow in `.github/workflows/pages.yml` deploys the site when changes are pushed to `main`. In the repository settings, enable GitHub Pages with **GitHub Actions** as the build and deployment source.
