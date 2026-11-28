/**
 * Libraries a plugin's browser bundle does not ship: the host provides them (one React for everyone).
 * Part of the SDK's public contract. Used by the plugin build and by Agent Crew's web app to provide them,
 * so keep this file free of Node imports. Icons are not shared (the package is huge): a plugin bundles the few it imports.
 */
export const SHARED_MODULES = ['react', 'react/jsx-runtime', 'react-dom', 'antd', 'styled-components'] as const;

export type SharedModule = (typeof SHARED_MODULES)[number];
