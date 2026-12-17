import { ESLint, Linter } from 'eslint';
import graphqlPlugin from '@graphql-eslint/eslint-plugin';
import { loadGraphQLConfig } from '../src/graphql-config.js';

describe('loadGraphQLConfig', () => {
  const nodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    // Config is cached only outside of test environment
    process.env.NODE_ENV = 'development';
  });

  afterEach(() => {
    process.env.NODE_ENV = nodeEnv;
  });

  it('should cache programmatic config per config', () => {
    const configA = loadGraphQLConfig({
      graphQLConfig: { schema: 'type Query { cacheA: String }' },
      filePath: 'a.graphql',
    });
    const configB = loadGraphQLConfig({
      graphQLConfig: { schema: 'type Query { cacheB: String }' },
      filePath: 'b.graphql',
    });

    expect(configA.getDefault().schema).toBe('type Query { cacheA: String }');
    expect(configB.getDefault().schema).toBe('type Query { cacheB: String }');
    expect(
      loadGraphQLConfig({
        graphQLConfig: { schema: 'type Query { cacheA: String }' },
        filePath: 'c.graphql',
      }),
    ).toBe(configA);
  });

  it('should use graphQLConfig of each flat config block', () => {
    const linter = new Linter({ configType: 'flat' });
    const config = (files: string, schema: string): Linter.Config => ({
      files: [files],
      languageOptions: {
        parser: graphqlPlugin.parser,
        parserOptions: { graphQLConfig: { schema } },
      },
      plugins: { '@graphql-eslint': graphqlPlugin as ESLint.Plugin },
      rules: { '@graphql-eslint/fields-on-correct-type': 'error' },
    });
    const configs = [
      config('a/**/*.graphql', 'type Query { blockA: String }'),
      config('b/**/*.graphql', 'type Query { blockB: String }'),
    ];

    expect(linter.verify('{ blockA }', configs, 'a/query.graphql')).toEqual([]);
    expect(linter.verify('{ blockB }', configs, 'b/query.graphql')).toEqual([]);
  });
});
