import { notFound } from 'next/navigation';
import { catalogApi, type CatalogCategory, type CatalogProduct } from '@/lib/api';
import CategoryPageClient from './CategoryPageClient';

export const revalidate = 300;

export async function generateStaticParams() {
  try {
    const categories = await catalogApi.categories.list();
    if (Array.isArray(categories) && categories.length > 0) {
      return categories.map((c) => ({ slug: c.slug }));
    }
  } catch { }
  return [];
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  let category: CatalogCategory | null = null;
  let products: CatalogProduct[] = [];

  try {
    const data = await catalogApi.categories.detail(slug, {});
    category = data.category;
    products = data.products;
  } catch {
    notFound();
  }

  return (
    <CategoryPageClient
      slug={slug}
      initialCategory={category}
      initialProducts={products}
    />
  );
}
