// Convex provides process.env here, but the Node types are not a dependency of this project.
declare const process: { env: { CONVEX_SITE_URL?: string } };

export default {
  providers: [
    {
      domain: process.env.CONVEX_SITE_URL,
      applicationID: "convex",
    },
  ],
};
