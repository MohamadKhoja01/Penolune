import { App } from './ui/app.js';
import { loadProjectDB } from './engine/db.js';

window.addEventListener('DOMContentLoaded', async () => {
  let projectData = null;
  try {
    projectData = await loadProjectDB('scribestudio.project.v1');
  } catch (e) {
    console.warn('Failed to load project from IndexedDB:', e);
  }

  const app = new App(projectData);
  window.__app = app; // for debugging in console
  app.mount();
});
