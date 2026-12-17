import fs from 'node:fs';
import path from 'node:path';
import debugFactory from 'debug';
import {
  GraphQLConfig,
  GraphQLExtensionDeclaration,
  IGraphQLConfig,
  loadConfigSync,
} from 'graphql-config';
import { CodeFileLoader } from '@graphql-tools/code-file-loader';
import { ParserConfigGraphQLConfig } from './types.js';

const debug = debugFactory('graphql-eslint:graphql-config');
let onDiskGraphQLConfig: GraphQLConfig | undefined;
// Programmatic configs are cached per config, ESLint flat config can have several config blocks
// with a different `parserOptions.graphQLConfig` each
const programmaticGraphQLConfigs = new Map<string, GraphQLConfig>();

/**
 * Filepath can be a virtual file, so we need to find the first existing path
 *
 */
export function getFirstExistingPath(filePath: string): string {
  while (!fs.existsSync(filePath)) {
    filePath = path.dirname(filePath);
  }
  return filePath;
}

export function loadOnDiskGraphQLConfig(filePath: string): GraphQLConfig {
  return loadConfigSync({
    // load config relative to the file being linted
    rootDir: getFirstExistingPath(path.dirname(filePath)),
    throwOnMissing: false,
    extensions: [codeFileLoaderExtension],
  });
}

function getProgrammaticConfigCacheKey(config: IGraphQLConfig): string | undefined {
  try {
    return JSON.stringify(config);
  } catch {
    // e.g. circular structure, don't cache it
    return;
  }
}

export function loadGraphQLConfig({
  graphQLConfig: config,
  filePath,
}: ParserConfigGraphQLConfig): GraphQLConfig {
  // We don't want cache config on test environment
  // Otherwise schema and documents will be same for all tests
  const useCache = process.env.NODE_ENV !== 'test';
  const cacheKey = config && useCache ? getProgrammaticConfigCacheKey(config) : undefined;
  if (useCache) {
    const cachedConfig = config
      ? cacheKey !== undefined && programmaticGraphQLConfigs.get(cacheKey)
      : onDiskGraphQLConfig;
    if (cachedConfig) {
      return cachedConfig;
    }
  }
  debug('parserOptions.graphQLConfig: %o', config);
  const onDiskConfig = !config && loadOnDiskGraphQLConfig(filePath);
  if (onDiskConfig) {
    debug('GraphQL-Config path %o', onDiskConfig.filepath);
  }

  const configOptions =
    config && ('projects' in config || 'schemaPath' in config)
      ? config
      : {
          // if `schema` is `undefined` will throw error `Project 'default' not found`
          schema: config?.schema ?? '',
          ...config,
        };

  const graphQLConfig =
    onDiskConfig ||
    new GraphQLConfig({ config: configOptions, filepath: '' }, [codeFileLoaderExtension]);

  if (useCache) {
    if (!config) {
      onDiskGraphQLConfig = graphQLConfig;
    } else if (cacheKey !== undefined) {
      programmaticGraphQLConfigs.set(cacheKey, graphQLConfig);
    }
  }

  return graphQLConfig;
}

const codeFileLoaderExtension: GraphQLExtensionDeclaration = api => {
  const { schema, documents } = api.loaders;
  schema.register(new CodeFileLoader());
  documents.register(new CodeFileLoader());
  return { name: 'code-file-loaders' };
};
