import { useState } from "react";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { useAuth } from "@/hooks/use-auth";
import { Redirect, Link } from "wouter";
import { Helmet } from "react-helmet";
import { useQuery } from "@tanstack/react-query";
import { Job } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ClipboardList, Clock, CheckCircle, AlertTriangle, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";

export default function JobsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  
  // Fetch user's jobs
  const { data: jobs, isLoading: jobsLoading } = useQuery<Job[]>({
    queryKey: ["/api/jobs"],
    enabled: !!user,
  });
  
  // Redirect to login page if not authenticated
  if (!authLoading && !user) {
    return <Redirect to="/auth" />;
  }
  
  // Get jobs by status
  const pendingJobs = jobs?.filter(job => job.status === 'pending') || [];
  const completedJobs = jobs?.filter(job => job.status === 'completed') || [];
  
  // Filter jobs based on search term
  const filterJobs = (jobList: Job[]) => {
    if (!searchTerm) return jobList;
    
    const search = searchTerm.toLowerCase();
    return jobList.filter(job => 
      job.jobLocation.toLowerCase().includes(search) || 
      job.referenceNumber?.toLowerCase().includes(search) ||
      job.services.some(service => service.toLowerCase().includes(search))
    );
  };
  
  // Display badge based on urgency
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
  
  // Format services as a comma-separated list
  const formatServices = (services: string[]) => {
    return services.join(", ");
  };
  
  // Format date
  const formatDate = (date: Date | null) => {
    if (!date) return "N/A";
    return format(new Date(date), 'MMM d, yyyy');
  };
  
  return (
    <div className="min-h-screen flex flex-col">
      <Helmet>
        <title>My Jobs - The Traffic Plans Company</title>
        <meta name="description" content="View and manage your traffic plan requests and job submissions" />
      </Helmet>
      
      <Header />
      
      <main className="flex-grow flex flex-col">
        <div className="max-w-6xl mx-auto w-full px-4 py-8">
          <div className="mb-6 flex flex-col md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-3xl font-heading font-bold text-secondary flex items-center mb-2">
                <ClipboardList className="mr-3 h-6 w-6" />
                My Jobs
              </h1>
              <p className="text-muted-foreground">
                View and track the status of your traffic plan requests
              </p>
            </div>
            
            <div className="relative mt-4 md:mt-0 w-full md:w-64">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Search jobs..." 
                className="pl-8"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
          
          <Tabs defaultValue="pending" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-8">
              <TabsTrigger value="pending" className="flex items-center">
                <Clock className="h-4 w-4 mr-2" />
                Pending Jobs
              </TabsTrigger>
              <TabsTrigger value="completed" className="flex items-center">
                <CheckCircle className="h-4 w-4 mr-2" />
                Completed Jobs
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="pending">
              {jobsLoading ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <Card key={i}>
                      <CardHeader className="pb-2">
                        <Skeleton className="h-6 w-1/3" />
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          <Skeleton className="h-4 w-full" />
                          <Skeleton className="h-4 w-2/3" />
                          <Skeleton className="h-4 w-1/2" />
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : filterJobs(pendingJobs).length > 0 ? (
                <div className="space-y-4">
                  {filterJobs(pendingJobs).map((job) => (
                    <Card key={job.id}>
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-lg font-heading">
                            Job #{job.referenceNumber}
                          </CardTitle>
                          {getUrgencyBadge(job.urgency)}
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="grid gap-2 text-sm">
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                            <div>
                              <p className="text-muted-foreground">Location</p>
                              <p className="font-medium">{job.jobLocation}</p>
                            </div>
                            <div>
                              <p className="text-muted-foreground">Requested on</p>
                              <p className="font-medium">{formatDate(job.createdAt)}</p>
                            </div>
                            <div>
                              <p className="text-muted-foreground">Services</p>
                              <p className="font-medium">{formatServices(job.services)}</p>
                            </div>
                          </div>
                          
                          <div className="mt-2">
                            <p className="text-muted-foreground">Description</p>
                            <p className="line-clamp-2">{job.jobDescription}</p>
                          </div>
                          
                          <div className="mt-2 flex justify-end">
                            <Link to={`/job/${job.id}`}>
                              <Button size="sm" variant="outline">View Details</Button>
                            </Link>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center border rounded-lg">
                  <div className="flex justify-center mb-4">
                    <div className="bg-orange-100 p-3 rounded-full">
                      <ClipboardList className="h-8 w-8 text-primary" />
                    </div>
                  </div>
                  <h3 className="text-lg font-medium">No pending jobs found</h3>
                  <p className="text-muted-foreground mt-1 mb-4">
                    {searchTerm 
                      ? "Try adjusting your search terms"
                      : "You don't have any pending jobs at the moment"}
                  </p>
                  <Button>Submit a new job</Button>
                </div>
              )}
            </TabsContent>
            
            <TabsContent value="completed">
              {jobsLoading ? (
                <div className="space-y-4">
                  {[1, 2].map((i) => (
                    <Card key={i}>
                      <CardHeader className="pb-2">
                        <Skeleton className="h-6 w-1/3" />
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          <Skeleton className="h-4 w-full" />
                          <Skeleton className="h-4 w-2/3" />
                          <Skeleton className="h-4 w-1/2" />
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : filterJobs(completedJobs).length > 0 ? (
                <div className="space-y-4">
                  {filterJobs(completedJobs).map((job) => (
                    <Card key={job.id}>
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-lg font-heading">
                            Job #{job.referenceNumber}
                          </CardTitle>
                          <Badge className="bg-success text-white">Completed</Badge>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="grid gap-2 text-sm">
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                            <div>
                              <p className="text-muted-foreground">Location</p>
                              <p className="font-medium">{job.jobLocation}</p>
                            </div>
                            <div>
                              <p className="text-muted-foreground">Completed on</p>
                              <p className="font-medium">{formatDate(job.createdAt)}</p>
                            </div>
                            <div>
                              <p className="text-muted-foreground">Services</p>
                              <p className="font-medium">{formatServices(job.services)}</p>
                            </div>
                          </div>
                          
                          <div className="mt-2 flex justify-end gap-2">
                            <Link to={`/job/${job.id}`}>
                              <Button size="sm" variant="outline">View Details</Button>
                            </Link>
                            <Button size="sm" variant="default">Download Plan</Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center border rounded-lg">
                  <div className="flex justify-center mb-4">
                    <div className="bg-orange-100 p-3 rounded-full">
                      <CheckCircle className="h-8 w-8 text-primary" />
                    </div>
                  </div>
                  <h3 className="text-lg font-medium">No completed jobs found</h3>
                  <p className="text-muted-foreground mt-1 mb-4">
                    {searchTerm 
                      ? "Try adjusting your search terms"
                      : "You don't have any completed jobs yet"}
                  </p>
                  <Button>Submit a new job</Button>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </main>
      
      <Footer />
    </div>
  );
}