import { Hero } from '@/app/components/landing/Hero';
import { ProblemSection } from '@/app/components/landing/ProblemSection';
import { SolutionSection } from '@/app/components/landing/SolutionSection';
import { HowItWorksRedesign } from '@/app/components/landing/HowItWorksRedesign';
import { DemoPreview } from '@/app/components/landing/DemoPreview';
import { RoadmapSection } from '@/app/components/landing/RoadmapSection';
import { TestimonialsSection } from '@/app/components/landing/TestimonialsSection';
import { FooterCTA } from '@/app/components/landing/FooterCTA';
import { Footer } from '@/app/components/landing/Footer';

export default function HomePage() {
  return (
    <>
      <Hero />
      <ProblemSection />
      <SolutionSection />
      <HowItWorksRedesign />
      <DemoPreview />
      <RoadmapSection />
      <TestimonialsSection />
      <FooterCTA />
      <Footer />
    </>
  );
}
