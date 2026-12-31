# Recipe example: SaaS publisher

This example is the Semforge recipe. The generator stays in `recette/editeur-saas`. Do not change it to make a screen pass.

## What the recipe proves

1. Empty database, tenant opened.
2. Postgres connection to the publisher database, stream discovery, noise tables unchecked, emails hashed.
3. Domain discovery from the sources, retain, bind, draft build, signature.
4. Cited reads: entity lookup by key, related rows, record list, and a signed metric.

```bash
make recette
```

Workshop secrets stay out of this document. Use the local environment already set up for the recipe.
