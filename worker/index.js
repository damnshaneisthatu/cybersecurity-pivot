/* Sites Worker entry. The app is static; all files are served by the
   Workers assets binding. */
export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request);
  }
};
