// Production entry file. Run `npm run build` first.
import("./dist/server/main.mjs").catch((error) => {
  console.error("The site could not start. Has it been built?", error);
  process.exit(1);
});
