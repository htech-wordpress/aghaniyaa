import { useEffect, useState } from 'react';
import { SEO } from '@/components/SEO';
import { ScrollAnimation } from '@/components/ScrollAnimation';
import { ContactHero } from '@/components/contact/ContactHero';
import { ContactFormCard } from '@/components/contact/ContactFormCard';
import { ContactInfoSidebar } from '@/components/contact/ContactInfoSidebar';
import { ContactBranchesSection } from '@/components/contact/ContactBranchesSection';
import { ContactMapSection } from '@/components/contact/ContactMapSection';
import { subscribeToBranches, type Branch } from '@/lib/branches';
import { subscribeToStats, type CompanyStats, defaultStats } from '@/lib/stats';

export function Contact() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [stats, setStats] = useState<CompanyStats>(defaultStats);

  useEffect(() => {
    const unsubBranches = subscribeToBranches((data) => {
      setBranches(data);
    });
    const unsubStats = subscribeToStats((data) => {
      setStats(data);
    });
    return () => {
      unsubBranches();
      unsubStats();
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-50">
      <SEO
        title="Contact Us"
        description="Get in touch with Aghaniya Enterprises LLP for loan inquiries, customer support, or partnership opportunities. Our team is available to assist you across India."
        keywords="contact aghaniya enterprises, loan inquiry, customer support, office address Pune"
      />

      <ContactHero stats={stats} branchCount={branches.length} />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 -mt-12 pb-20 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <ScrollAnimation direction="up" delay={0.1} duration={0.5} className="lg:col-span-7 xl:col-span-8">
            <ContactFormCard loanProducts={stats.loanProducts} />
          </ScrollAnimation>

          <ScrollAnimation direction="up" delay={0.2} duration={0.5} className="lg:col-span-5 xl:col-span-4">
            <ContactInfoSidebar addresses={stats.addresses} />
          </ScrollAnimation>
        </div>

        <ScrollAnimation direction="up" delay={0.15} duration={0.5}>
          <ContactBranchesSection branches={branches} addresses={stats.addresses} />
        </ScrollAnimation>

        <ScrollAnimation direction="up" delay={0.2} duration={0.5}>
          <ContactMapSection headOffice={stats.addresses?.[0]} />
        </ScrollAnimation>
      </div>
    </div>
  );
}
