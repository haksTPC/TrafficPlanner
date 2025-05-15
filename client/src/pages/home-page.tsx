import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { MultiStepForm } from "@/components/multi-step-form";
import { Helmet } from "react-helmet";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Helmet>
        <title>The Traffic Plans Company - Traffic Management Request</title>
        <meta name="description" content="Submit your traffic management request easily with our online form. Get professional traffic management solutions for construction, events, and roadworks." />
      </Helmet>
      
      <Header />
      
      <main className="flex-grow flex flex-col">
        {/* Hero Banner with Construction Background */}
        <div className="relative">
          <div 
            className="h-40 bg-cover bg-center" 
            style={{ backgroundImage: "url('https://images.unsplash.com/photo-1541888946425-d81bb19240f5?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&h=300&q=80')" }}
          >
            <div className="absolute inset-0 bg-gradient-to-b from-secondary/70 to-secondary/90"></div>
          </div>
          <div className="absolute inset-0 flex items-center justify-center px-4">
            <h2 className="text-white text-2xl sm:text-3xl font-heading font-bold text-center">Traffic Management Request</h2>
          </div>
        </div>

        {/* Multi-step Form */}
        <MultiStepForm />
      </main>
      
      <Footer />
    </div>
  );
}
