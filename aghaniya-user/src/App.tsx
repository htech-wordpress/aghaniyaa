import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Home } from '@/pages/Home';
import { About } from '@/pages/About';
import { Contact } from '@/pages/Contact';
import { Loans } from '@/pages/Loans';
import { LoanDetail } from '@/pages/LoanDetail';
// import { CreditCards } from '@/pages/CreditCards';
import { EMICalculator } from '@/pages/EMICalculator';
import { OurTeam } from '@/pages/OurTeam';

// import { BecomeDSA } from '@/pages/BecomeDSA';
import { Testimonials } from '@/pages/Testimonials';
import { WhatsAppButton } from '@/components/WhatsAppButton';
import { EMICalculatorButton } from '@/components/EMICalculatorButton';
import { Careers } from './pages/Careers';
// import { CertificatesAwards } from '@/pages/CertificatesAwards';
// import { Media } from '@/pages/Media';
import { Partners } from '@/pages/Partners';
import { PrivacyPolicy } from '@/pages/PrivacyPolicy';
import { TermsOfService } from '@/pages/TermsOfService';
import { ScrollToTop } from '@/components/ScrollToTop';

function App() {
  // Get base path from Vite config
  const basePath = import.meta.env.BASE_URL;

  return (
    <BrowserRouter basename={basePath}>
      <ScrollToTop />
      <div className="flex flex-col min-h-screen overflow-x-hidden w-full">
        <Header />
        <main className="flex-grow pt-16 md:pt-20">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/loans" element={<Loans />} />
            <Route path="/loans/:loanType" element={<LoanDetail />} />
            {/* <Route path="/credit-cards" element={<CreditCards />} /> */}
            <Route path="/emi-calculator" element={<EMICalculator />} />
            <Route path="/our-team" element={<OurTeam />} />
            <Route path="/careers" element={<Careers />} />
            {/* <Route path="/becomedsa" element={<BecomeDSA />} /> */}
            <Route path="/testimonials" element={<Testimonials />} />
            {/* <Route path="/certificates-awards" element={<CertificatesAwards />} />
            <Route path="/media" element={<Media />} /> */}
            <Route path="/partners" element={<Partners />} />
            <Route path="/privacy-policy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<TermsOfService />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <Footer />
        <EMICalculatorButton />
        <WhatsAppButton />
      </div>
    </BrowserRouter>
  );
}

export default App;
