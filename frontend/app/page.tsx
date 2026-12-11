import dynamic from 'next/dynamic';
import Navbar from '@/components/homepage/Navbar';
import Hero from '@/components/homepage/Hero';
import Categories from '@/components/homepage/Categories';
import FeaturedProducts from '@/components/homepage/FeaturedProducts';

const NewArrivals = dynamic(() => import('@/components/homepage/NewArrivals'));
const BestSellingProducts = dynamic(() => import('@/components/homepage/BestSellingProducts'));
const PosterStrip = dynamic(() => import('@/components/homepage/PosterStrip'));
const TrustedBrandsSuppliers = dynamic(() => import('@/components/homepage/TrustedBrandsSuppliers'));
const DealsSection = dynamic(() => import('@/components/homepage/DealsSection'));
const TrustSection = dynamic(() => import('@/components/homepage/TrustSection'));
const Newsletter = dynamic(() => import('@/components/homepage/Newsletter'));
const NMapSection = dynamic(() => import('@/components/homepage/mapsection'));
const Footer = dynamic(() => import('@/components/homepage/Footer'));
const SupportWidget = dynamic(() => import('@/components/homepage/SupportWidget'));

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main className="flex-grow">
        <Hero />
        <Categories />
        <FeaturedProducts />
        <NewArrivals />
        <BestSellingProducts />
        <PosterStrip />
        <DealsSection />

        <TrustedBrandsSuppliers />
        <TrustSection />
        <Newsletter />
        <NMapSection />
      </main>

      <Footer />

      <SupportWidget shopName="Razestore" />
    </div>
  );
}
