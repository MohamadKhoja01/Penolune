import { App } from './ui/app.js';
import { resolveInitialProject } from './data/projectStore.js';

window.addEventListener('DOMContentLoaded', async () => {
  let projectData = null;
  try {
    projectData = await resolveInitialProject(); // last-open project, migrating the legacy slot once
  } catch (e) {
    console.warn('Failed to load project from IndexedDB:', e);
  }

  const app = new App(projectData);
  window.__app = app; // for debugging in console
  app.mount();
});
