export function sketch(markup: string, width: number, height: number): SVGSVGElement {
  const page = new DOMParser().parseFromString(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" aria-hidden="true" class="sketch">${markup}</svg>`,
    'image/svg+xml',
  );
  return document.importNode(page.documentElement, true) as unknown as SVGSVGElement;
}
