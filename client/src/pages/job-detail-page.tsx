import { useState, useEffect } from "react";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { useAuth } from "@/hooks/use-auth";
import { Redirect, useRoute, Link } from "wouter";
import { Helmet } from "react-helmet";
import { useQuery } from "@tanstack/react-query";
import { Job, Client } from "@shared/schema";
import { 
  Card, 
  CardContent, 
  CardFooter, 
  CardHeader, 
  CardTitle, 
  CardDescription 
} from "@/components/ui/card";
import { 
  FileText, 
  MapPin, 
  Calendar, 
  Clock, 
  Briefcase, 
  User, 
  Building, 
  AlertTriangle, 
  CheckCircle, 
  ArrowLeft, 
  Download,
  Loader2 
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

export default function JobDetailPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [, params] = useRoute("/job/:id");
  const { toast } = useToast();
  const jobId = params?.id ? parseInt(params.id) : undefined;
  
  // Fetch job details
  const { 
    data: job, 
    isLoading: jobLoading, 
    error: jobError
  } = useQuery<Job>({
    queryKey: ["/api/jobs", jobId],
    enabled: !!jobId && !!user,
  });
  
  // Fetch client details
  const { 
    data: client, 
    isLoading: clientLoading
  } = useQuery<Client>({
    queryKey: ["/api/clients", job?.clientId],
    enabled: !!job?.clientId && !!user,
  });
  
  // Redirect to login page if not authenticated
  if (!authLoading && !user) {
    return <Redirect to="/auth" />;
  }
  
  // Redirect to jobs page if no job ID provided
  if (!jobId) {
    return <Redirect to="/jobs" />;
  }
  
  // Display loading state
  if (jobLoading || clientLoading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-grow flex items-center justify-center">
          <div className="flex flex-col items-center">
            <Loader2 className="h-10 w-10 animate-spin text-primary mb-4" />
            <p className="text-secondary font-medium">Loading job details...</p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }
  
  // Display error state
  if (jobError || !job) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-grow flex items-center justify-center px-4">
          <Card className="w-full max-w-lg">
            <CardHeader>
              <CardTitle className="flex items-center text-destructive">
                <AlertCircle className="h-5 w-5 mr-2" />
                Error Loading Job
              </CardTitle>
              <CardDescription>
                We couldn't load the job details you requested.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground mb-4">
                The job you're looking for may have been deleted or you may not have permission to view it.
              </p>
            </CardContent>
            <CardFooter>
              <Link to="/jobs">
                <Button className="w-full">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Return to Jobs List
                </Button>
              </Link>
            </CardFooter>
          </Card>
        </main>
        <Footer />
      </div>
    );
  }
  
  // Format services as a comma-separated list
  const formatServices = (services: string[]) => {
    return services.join(", ");
  };
  
  // Format date
  const formatDate = (date: Date | null) => {
    if (!date) return "N/A";
    return format(new Date(date), 'MMMM d, yyyy');
  };
  
  // Get status badge
  const getStatusBadge = (status: string) => {
    switch(status.toLowerCase()) {
      case 'pending':
        return <Badge className="bg-warning text-white">Pending</Badge>;
      case 'in-progress':
        return <Badge className="bg-primary text-white">In Progress</Badge>;
      case 'completed':
        return <Badge className="bg-success text-white">Completed</Badge>;
      case 'rejected':
        return <Badge variant="destructive">Rejected</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };
  
  // Urgency indicator
  const getUrgencyBadge = (urgency: string) => {
    switch(urgency.toLowerCase()) {
      case 'high':
        return <Badge variant="destructive">Urgent</Badge>;
      case 'medium':
        return <Badge className="bg-warning text-white">Medium</Badge>;
      default:
        return <Badge variant="outline">Normal</Badge>;
    }
  };
  
  // Handle plan download
  const handleDownload = () => {
    // In a real application, this would connect to an API to download the file
    toast({
      title: "Download started",
      description: "Your traffic plan is being downloaded",
      className: "bg-success text-white",
    });
  };
  
  return (
    <div className="min-h-screen flex flex-col">
      <Helmet>
        <title>Job #{job.referenceNumber} - The Traffic Plans Company</title>
        <meta name="description" content={`Details for job #${job.referenceNumber} at ${job.jobLocation}`} />
      </Helmet>
      
      <Header />
      
      <main className="flex-grow py-8 px-4">
        <div className="max-w-5xl mx-auto">
          {/* Back link */}
          <Link to="/jobs" className="inline-flex items-center text-sm mb-6 text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Jobs
          </Link>
          
          {/* Job Header */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-6">
            <div>
              <h1 className="text-3xl font-heading font-bold text-secondary flex items-center mb-2">
                <FileText className="mr-3 h-6 w-6" />
                Job #{job.referenceNumber}
              </h1>
              <div className="flex items-center flex-wrap gap-2">
                <span className="text-muted-foreground">
                  Submitted on {formatDate(job.createdAt)}
                </span>
                <span className="text-muted-foreground mx-2">•</span>
                {getStatusBadge(job.status)}
                <span className="text-muted-foreground mx-2">•</span>
                {getUrgencyBadge(job.urgency)}
              </div>
            </div>
            
            {job.status === 'completed' && (
              <Button 
                className="mt-4 md:mt-0"
                onClick={handleDownload}
              >
                <Download className="h-4 w-4 mr-2" />
                Download Plan
              </Button>
            )}
          </div>
          
          {/* Job Details Card */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="text-xl">Job Details</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <div className="text-sm font-medium text-muted-foreground flex items-center">
                    <MapPin className="h-4 w-4 mr-2" />
                    Location
                  </div>
                  <div className="font-medium">{job.jobLocation}</div>
                </div>
                
                <div className="space-y-1">
                  <div className="text-sm font-medium text-muted-foreground flex items-center">
                    <Calendar className="h-4 w-4 mr-2" />
                    Submission Date
                  </div>
                  <div className="font-medium">{formatDate(job.createdAt)}</div>
                </div>
                
                <div className="space-y-1">
                  <div className="text-sm font-medium text-muted-foreground flex items-center">
                    <Clock className="h-4 w-4 mr-2" />
                    Urgency
                  </div>
                  <div className="font-medium flex items-center">
                    <span className="mr-2">{job.urgency}</span>
                    {job.urgency.toLowerCase() === 'high' && (
                      <AlertTriangle className="h-4 w-4 text-destructive" />
                    )}
                  </div>
                </div>
                
                <div className="space-y-1">
                  <div className="text-sm font-medium text-muted-foreground flex items-center">
                    <Briefcase className="h-4 w-4 mr-2" />
                    Services Requested
                  </div>
                  <div className="font-medium">{formatServices(job.services)}</div>
                </div>
              </div>
              
              <Separator />
              
              <div>
                <div className="text-sm font-medium text-muted-foreground mb-2">
                  Job Description
                </div>
                <div className="whitespace-pre-line">{job.jobDescription}</div>
              </div>
              
              {job.attachments && job.attachments.length > 0 && (
                <>
                  <Separator />
                  <div>
                    <div className="text-sm font-medium text-muted-foreground mb-2">
                      Attachments
                    </div>
                    <ul className="space-y-1">
                      {job.attachments.map((attachment, index) => (
                        <li key={index} className="flex items-center">
                          <FileText className="h-4 w-4 mr-2 text-muted-foreground" />
                          <span>{attachment}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
          
          {/* Client Information Card */}
          {client && (
            <Card>
              <CardHeader>
                <CardTitle className="text-xl">Client Information</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <div className="text-sm font-medium text-muted-foreground flex items-center">
                      <Building className="h-4 w-4 mr-2" />
                      Company Name
                    </div>
                    <div className="font-medium">{client.companyName}</div>
                  </div>
                  
                  <div className="space-y-1">
                    <div className="text-sm font-medium text-muted-foreground flex items-center">
                      <FileText className="h-4 w-4 mr-2" />
                      ABN
                    </div>
                    <div className="font-medium">{client.abn || 'N/A'}</div>
                  </div>
                  
                  <div className="space-y-1">
                    <div className="text-sm font-medium text-muted-foreground flex items-center">
                      <User className="h-4 w-4 mr-2" />
                      Contact Name
                    </div>
                    <div className="font-medium">{client.contactName}</div>
                  </div>
                  
                  <div className="space-y-1">
                    <div className="text-sm font-medium text-muted-foreground flex items-center">
                      <Briefcase className="h-4 w-4 mr-2" />
                      Position
                    </div>
                    <div className="font-medium">{client.contactPosition || 'N/A'}</div>
                  </div>
                </div>
              </CardContent>
              <CardFooter>
                <div className="text-sm text-muted-foreground">
                  <CheckCircle className="h-4 w-4 inline-block mr-2 text-success" />
                  Contact details verified
                </div>
              </CardFooter>
            </Card>
          )}
        </div>
      </main>
      
      <Footer />
    </div>
  );
}