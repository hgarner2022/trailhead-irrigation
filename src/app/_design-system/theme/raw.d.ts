// Vite's `?raw` import: a file's text. Used by the Foundations page to read tokens.css itself, so the page can never drift from it.
declare module "*.css?raw" {
  const text: string
  export default text
}
