---
'@graphql-eslint/eslint-plugin': patch
---

Cache the programmatic `parserOptions.graphQLConfig` per config, so flat config blocks with
different `graphQLConfig` lint their files against their own schema and documents instead of the
first block's (fixes #2962).
