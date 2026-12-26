import React from 'react';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import ProductCard from '@/components/ProductCard';
import InteractiveDressingRoom from '@/components/InteractiveDressingRoom';
import { ArrowRight, Sparkles, Truck, ChevronRight } from 'lucide-react';

export const revalidate = 0;

async function getHomePageData() {
  try {
   const banners = await prisma.banner.findMany({
  where: { isActive: true },
  orderBy: { position: "asc" },
});


    const categories = await prisma.category.findMany({
      include: { _count: { select: { products: true } } },
    });

    const newArrivals = await prisma.product.findMany({
      where: { isActive: true },
      take: 8,
      include: { category: true, variants: true, reviews: { select: { rating: true } } },
      orderBy: { createdAt: 'desc' },
    });

    const bestSellers = await prisma.product.findMany({
      where: { isActive: true },
      take: 8,
      include: { category: true, variants: true, reviews: { select: { rating: true } } },
      orderBy: { stock: 'desc' },
    });

    const featuredProducts = await prisma.product.findMany({
      where: { isActive: true },
      take: 8,
      include: { category: true, variants: true, reviews: { select: { rating: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return {
      banners: banners.length > 0 ? banners : [
        {
          id: 'b1',
          title: "The Royal Elegance Collection '26",
          subtitle: "Bespoke Couture for Modern Connoisseurs",
          image: "https://images.unsplash.com/photo-1490578474895-699cd4e2cf59?auto=format&fit=crop&w=1920&q=80",
          linkUrl: "/shop",
          ctaText: "Shop Collection",
        }
      ],
      categories,
      newArrivals: newArrivals.map(p => ({
        ...p,
        images: typeof p.images === 'string' ? JSON.parse(p.images) : p.images,
        rating: p.reviews.length > 0 ? Math.round((p.reviews.reduce((a, b) => a + b.rating, 0) / p.reviews.length) * 10) / 10 : 5.0,
      })),
      bestSellers: bestSellers.map(p => ({
        ...p,
        images: typeof p.images === 'string' ? JSON.parse(p.images) : p.images,
        rating: p.reviews.length > 0 ? Math.round((p.reviews.reduce((a, b) => a + b.rating, 0) / p.reviews.length) * 10) / 10 : 5.0,
      })),
      featuredProducts: featuredProducts.map(p => ({
        ...p,
        images: typeof p.images === 'string' ? JSON.parse(p.images) : p.images,
        rating: p.reviews.length > 0 ? Math.round((p.reviews.reduce((a, b) => a + b.rating, 0) / p.reviews.length) * 10) / 10 : 5.0,
      })),
    };
  } catch (e) {
    return { banners: [], categories: [], newArrivals: [], bestSellers: [], featuredProducts: [] };
  }
}

export default async function HomePage() {
  const data = await getHomePageData();

  const fallbackHeroBanner = {
    id: "default-banner",
    title: "The Royal Elegance Collection '26",
    subtitle: "Bespoke couture for modern connoisseurs.",
    image:
      "https://images.unsplash.com/photo-1496747611176-843222e1e57c?auto=format&fit=crop&w=1920&q=80",
    linkText: "Shop Collection",
  };

  const heroBanner =
    data?.banners?.[0] ?? fallbackHeroBanner;

  return (
    <div className="space-y-24 pb-20">
      {/* 1. Hero Section */}
      <section className="relative min-h-[88vh] flex items-center justify-center overflow-hidden">
        {/* Parallax Background */}
        <div className="absolute inset-0 z-0">
          <img
           src={heroBanner?.image || fallbackHeroBanner.image}
            alt="AL-JO Fashion Banner"
            className="w-full h-full object-cover object-center filter brightness-[0.75] contrast-[0.95] scale-105 transition-transform duration-1000"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#fffdfa] via-[#fffdfa]/50 to-transparent" />
          <div className="absolute inset-0 bg-[#fffdfa]/20" />
        </div>

        {/* Hero Content */}
        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6 pt-16">
          <div className="inline-flex items-center space-x-2.5 px-5 py-2 rounded-full bg-white/95 border border-[#c89d7c]/40 text-[#a66e4e] text-xs font-bold uppercase tracking-widest backdrop-blur-md shadow-md animate-float">
            <Sparkles className="w-4 h-4 text-[#c89d7c]" />
            <span>AL-JO HAUTE COUTURE 2026</span>
          </div>

          <h1 className="text-4xl sm:text-6xl md:text-7xl font-serif font-extrabold tracking-tight text-[#332720] leading-[1.1]">
            <span className="block text-gold-bright">{heroBanner.title}</span>
          </h1>

          <p className="max-w-2xl mx-auto text-base sm:text-lg text-[#5e493c] font-medium leading-relaxed">{heroBanner.subtitle}</p>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/shop"
              className="w-full sm:w-auto px-9 py-4 rounded-full bg-gold-gradient text-white font-extrabold text-xs uppercase tracking-widest hover:scale-105 transition-transform shadow-xl flex items-center justify-center gap-2"
            >
              Explore Collection <ArrowRight className="w-4 h-4 ml-1" />
            </Link>
            <Link
              href="/shop?newArrival=true"
              className="w-full sm:w-auto px-9 py-4 rounded-full bg-white/90 border border-[#e3d5c5] text-[#332720] font-bold text-xs uppercase tracking-widest hover:bg-white transition-colors backdrop-blur-md flex items-center justify-center shadow-md"
            >
              New Arrivals
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Interactive Animated Virtual Dressing Studio */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <InteractiveDressingRoom />
      </section>

      {/* 3. Delivery information */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-6 rounded-3xl glass-card border border-[#ede2d5] flex items-start gap-4">
          <Truck className="w-6 h-6 text-[#a66e4e] shrink-0" />
          <div><h2 className="font-bold text-[#332720]">Delivery and support</h2><p className="text-sm text-[#7a6b61] mt-1">Shipping fee ₹80. Estimated delivery is 2 days to 1 week. Damaged or incorrect item reports must be made within 5 days with an unboxing video.</p><Link className="text-sm underline text-[#a66e4e]" href="/shipping">Read delivery and refund policies</Link></div>
        </div>
      </section>

      {/* 4. Featured Categories Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#a67c5b]">CURATED SELECTION</span>
            <h2 className="text-3xl sm:text-4xl font-serif font-bold text-[#332720] mt-1">Featured Categories</h2>
          </div>
          <Link
            href="/shop"
            className="mt-3 md:mt-0 text-sm font-bold text-[#a66e4e] hover:text-[#c89d7c] inline-flex items-center group"
          >
            View All Categories <ChevronRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {data.categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/shop?category=${cat.slug}`}
              className="group relative h-96 rounded-3xl overflow-hidden glass-card border border-[#ede2d5] hover:border-[#c89d7c] transition-all duration-500 shadow-md"
            >
              <img
                src={cat.image || 'https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=800&q=80'}
                alt={cat.name}
                className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-700 filter brightness-95"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#332720]/85 via-[#332720]/30 to-transparent" />
              <div className="absolute bottom-6 left-6 right-6 space-y-2 text-white">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-white bg-white/20 border border-white/30 px-2.5 py-1 rounded-full backdrop-blur-md">
                  {cat._count.products} Designs
                </span>
                <h3 className="text-2xl font-serif font-bold text-white group-hover:text-amber-100 transition-colors">
                  {cat.name}
                </h3>
                <p className="text-xs text-neutral-200 line-clamp-2">{cat.description}</p>
                <div className="pt-2 text-xs font-bold text-white flex items-center group-hover:translate-x-1 transition-transform">
                  Explore Collection <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 5. New Arrivals */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#a67c5b]">FRESH OFF THE ATELIER</span>
            <h2 className="text-3xl sm:text-4xl font-serif font-bold text-[#332720] mt-1">New Arrivals</h2>
          </div>
          <Link
            href="/shop?newArrival=true"
            className="mt-3 md:mt-0 text-sm font-bold text-[#a66e4e] hover:text-[#c89d7c] inline-flex items-center group"
          >
            See New Arrivals <ChevronRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {data.newArrivals.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 6. Best Sellers */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#a67c5b]">MOST COVETED PIECES</span>
            <h2 className="text-3xl sm:text-4xl font-serif font-bold text-[#332720] mt-1">Best Sellers</h2>
          </div>
          <Link
            href="/shop?bestSeller=true"
            className="mt-3 md:mt-0 text-sm font-bold text-[#a66e4e] hover:text-[#c89d7c] inline-flex items-center group"
          >
            Shop Best Sellers <ChevronRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {data.bestSellers.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

    </div>
  );
}
