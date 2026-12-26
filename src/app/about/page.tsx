import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export default function AboutPage() {
  return <div className="max-w-3xl mx-auto px-4 py-16 space-y-6">
    <p className="text-xs font-bold uppercase tracking-widest text-amber-400">ABOUT AL-JO</p>
    <h1 className="text-4xl font-serif font-bold text-neutral-100">AL-JO Fashion</h1>
    <p className="text-neutral-300 leading-relaxed">AL-JO Fashion is a new online fashion business based in Rameswaram, Tamil Nadu. Browse the current catalogue and product prices in our shop.</p>
    <p className="text-neutral-300 leading-relaxed">For questions about an order, delivery, or a product, contact us by phone or email on our contact page. Shipping, refund, and other terms are available below.</p>
    <div className="flex flex-wrap gap-4"><Link href="/shop" className="inline-flex items-center px-5 py-3 rounded-xl bg-amber-400 text-neutral-950 font-bold">Browse shop <ArrowRight className="w-4 h-4 ml-2" /></Link><Link href="/contact" className="px-5 py-3 rounded-xl border border-neutral-700">Contact us</Link></div>
  </div>;
}
