export type BrowsableProduct = { name: string; category: string; publicDescription: string | null };

function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es").trim();
}

export function filterProducts<T extends BrowsableProduct>(products: T[], query: string, category: string | null): T[] {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  return products.filter(product => {
    const text = normalize(`${product.name} ${product.category} ${product.publicDescription ?? ""}`);
    return (category === null || product.category === category) && terms.every(term => text.includes(term));
  });
}
