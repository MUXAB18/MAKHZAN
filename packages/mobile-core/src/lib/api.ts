import { sessionManager } from './session';

/** The only way the app talks to the backend: attaches and refreshes tokens. The app never touches the database. */
export const api = sessionManager.client;
