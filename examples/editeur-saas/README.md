# Recipe example: SaaS publisher

This example is the Semforge recipe. The generator and the oracle stay in `recette/editeur-saas`. Do not change them to make a screen pass.

## What the recipe proves

1. Empty database, tenant opened.
2. Postgres connection to the publisher database, stream discovery, noise tables unchecked, emails hashed.
3. `saas_revenue` proposal, binding, draft build, signature.
4. 24 months. March 2025 = `16536.41`. Assistant March 2026 = `57448.41`. Stripe March 2025 = `14193.24`.

```bash
make recette
```

Workshop secrets stay out of this document. Use the local environment already set up for the recipe.
