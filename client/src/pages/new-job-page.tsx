import React, { useState } from "react";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { useAuth } from "@/hooks/use-auth";
import { Redirect, useLocation } from "wouter";
import { Helmet } from "react-helmet";
import { useMutation, useQuery } from "@tanstack/react-query";
import { jobFormSchema, Client, JobFormData } from "@shared/schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import {
  Clipboard,
  MapPin,
  FileText,
  AlertTriangle,
  Upload,
  Building,
  User,
  Clock,
  Loader2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";

// Service options for the form
const serviceOptions = [
  { id: "urgent-callback", label: "URGENT CALL BACK" },
  { id: "traffic-management", label: "TRAFFIC MANAGEMENT PLANS" },
  { id: "swept-path", label: "SWEPT PATH ASSESSMENTS" },
  { id: "construction-management", label: "CONSTRUCTION MANAGEMENT PLANS" },
  { id: "traffic-impact", label: "TRAFFIC IMPACT ASSESSMENTS" },
  { id: "other", label: "OTHER" }
];

// Urgency levels
const urgencyOptions = [
  { value: "low", label: "Low - Standard timeframe (5-7 business days)" },
  { value: "medium", label: "Medium - Priority (2-4 business days)" },
  { value: "high", label: "High - Urgent (24-48 hours)" }
];

export default function NewJobPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [attachments, setAttachments] = useState<File[]>([]);
  
  // Fetch client profile if exists
  const { data: clientProfile } = useQuery<Client | null>({
    queryKey: ["/api/client"],
    enabled: !!user,
  });
  
  // Setup form with validation
  const form = useForm<JobFormData>({
    resolver: zodResolver(jobFormSchema),
    defaultValues: {
      companyName: clientProfile?.companyName || "",
      abn: clientProfile?.abn || "",
      contactName: clientProfile?.contactName || "",
      contactPosition: clientProfile?.contactPosition || "",
      jobLocation: "",
      urgency: "medium",
      services: [],
      jobDescription: ""
    }
  });
  
  // Set client info when profile is loaded
  React.useEffect(() => {
    if (clientProfile) {
      form.setValue("companyName", clientProfile.companyName);
      form.setValue("abn", clientProfile.abn);
      form.setValue("contactName", clientProfile.contactName);
      form.setValue("contactPosition", clientProfile.contactPosition || "");
    }
  }, [clientProfile, form]);
  
  // Job submission mutation
  const submitMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const res = await fetch("/api/jobs", {
        method: "POST",
        body: data,
        // Don't set Content-Type header when sending FormData
        // Browser will automatically set it with the correct boundary
      });
      
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || "Failed to submit job");
      }
      
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Job submitted successfully",
        description: "Your traffic plan request has been received",
        className: "bg-success text-white",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      setLocation("/jobs");
    },
    onError: (error: Error) => {
      toast({
        title: "Submission failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Handle form submission
  const onSubmit = (data: JobFormData) => {
    // Create FormData for multipart/form-data (for file uploads)
    const formData = new FormData();
    
    // Add all form fields
    Object.entries(data).forEach(([key, value]) => {
      if (Array.isArray(value)) {
        // Handle arrays like services
        value.forEach((item) => {
          formData.append(key, item);
        });
      } else {
        formData.append(key, value as string);
      }
    });
    
    // Add attachments
    attachments.forEach((file) => {
      formData.append('attachments', file);
    });
    
    // Submit the form
    submitMutation.mutate(formData);
  };
  
  // Handle file selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const fileArray = Array.from(e.target.files);
      setAttachments([...attachments, ...fileArray]);
    }
  };
  
  // Remove a selected file
  const removeFile = (index: number) => {
    const newFiles = [...attachments];
    newFiles.splice(index, 1);
    setAttachments(newFiles);
  };
  
  // Redirect to login page if not authenticated
  if (!authLoading && !user) {
    return <Redirect to="/auth" />;
  }
  
  return (
    <div className="min-h-screen flex flex-col">
      <Helmet>
        <title>Submit New Job - The Traffic Plans Company</title>
        <meta name="description" content="Submit a new traffic plan request to The Traffic Plans Company" />
      </Helmet>
      
      <Header />
      
      <main className="flex-grow py-8 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-heading font-bold text-secondary flex items-center mb-2">
              <Clipboard className="mr-3 h-6 w-6" />
              Submit New Job
            </h1>
            <p className="text-muted-foreground">
              Fill out the form below to request a traffic plan
            </p>
          </div>
          
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              {/* Client Information */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center text-xl">
                    <Building className="mr-2 h-5 w-5" />
                    Client Information
                  </CardTitle>
                  <CardDescription>
                    Your company and contact details
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="companyName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Company Name</FormLabel>
                          <FormControl>
                            <Input placeholder="ABC Construction" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="abn"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>ABN (if applicable)</FormLabel>
                          <FormControl>
                            <Input placeholder="12 345 678 901" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="contactName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Contact Name</FormLabel>
                          <FormControl>
                            <Input placeholder="John Smith" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="contactPosition"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Position</FormLabel>
                          <FormControl>
                            <Input placeholder="Project Manager" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </CardContent>
              </Card>
              
              {/* Job Details */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center text-xl">
                    <FileText className="mr-2 h-5 w-5" />
                    Job Details
                  </CardTitle>
                  <CardDescription>
                    Provide information about the traffic plan you need
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <FormField
                    control={form.control}
                    name="jobLocation"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Job Location</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <MapPin className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                            <Input className="pl-10" placeholder="123 Main Street, Sydney NSW 2000" {...field} />
                          </div>
                        </FormControl>
                        <FormDescription>
                          Please provide the full address of the job site
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="urgency"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Urgency Level</FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          defaultValue={field.value}
                        >
                          <FormControl>
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="Select urgency level" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {urgencyOptions.map((option) => (
                              <SelectItem key={option.value} value={option.value}>
                                <div className="flex items-center">
                                  {option.value === 'high' && (
                                    <AlertTriangle className="mr-2 h-4 w-4 text-destructive" />
                                  )}
                                  {option.value === 'medium' && (
                                    <Clock className="mr-2 h-4 w-4 text-warning" />
                                  )}
                                  {option.label}
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="services"
                    render={() => (
                      <FormItem>
                        <div className="mb-4">
                          <FormLabel>Required Services</FormLabel>
                          <FormDescription>
                            Select all services that you need for this job
                          </FormDescription>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {serviceOptions.map((service) => (
                            <FormField
                              key={service.id}
                              control={form.control}
                              name="services"
                              render={({ field }) => {
                                return (
                                  <FormItem
                                    key={service.id}
                                    className="flex flex-row items-start space-x-3 space-y-0 p-3 border rounded-md"
                                  >
                                    <FormControl>
                                      <Checkbox
                                        checked={field.value?.includes(service.label)}
                                        onCheckedChange={(checked) => {
                                          const updatedValue = checked
                                            ? [...field.value, service.label]
                                            : field.value?.filter(
                                                (value) => value !== service.label
                                              );
                                          field.onChange(updatedValue);
                                        }}
                                      />
                                    </FormControl>
                                    <FormLabel className="font-normal cursor-pointer">
                                      {service.label}
                                    </FormLabel>
                                  </FormItem>
                                );
                              }}
                            />
                          ))}
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="jobDescription"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Job Description</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Please provide details about the project, specific requirements, and any other relevant information..."
                            className="min-h-[120px]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <div className="space-y-3">
                    <FormLabel>Attachments</FormLabel>
                    <div className="flex items-center justify-center w-full">
                      <label
                        htmlFor="file-upload"
                        className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-lg cursor-pointer bg-muted/50 hover:bg-muted/70 transition-colors"
                      >
                        <div className="flex flex-col items-center justify-center pt-5 pb-6">
                          <Upload className="w-8 h-8 mb-2 text-muted-foreground" />
                          <p className="mb-1 text-sm text-muted-foreground">
                            <span className="font-semibold">Click to upload</span> or drag and drop
                          </p>
                          <p className="text-xs text-muted-foreground">
                            PDF, PNG, JPG (MAX. 5MB per file)
                          </p>
                        </div>
                        <input
                          id="file-upload"
                          type="file"
                          className="hidden"
                          multiple
                          onChange={handleFileChange}
                          accept=".pdf,.png,.jpg,.jpeg"
                        />
                      </label>
                    </div>
                    
                    {attachments.length > 0 && (
                      <div className="mt-4">
                        <p className="text-sm font-medium mb-2">Selected Files:</p>
                        <div className="space-y-2">
                          {attachments.map((file, index) => (
                            <div
                              key={index}
                              className="flex items-center justify-between p-2 border rounded-md bg-muted/30"
                            >
                              <div className="flex items-center">
                                <FileText className="h-4 w-4 mr-2 text-muted-foreground" />
                                <span className="text-sm truncate max-w-xs">{file.name}</span>
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => removeFile(index)}
                                className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                              >
                                <span className="sr-only">Remove</span>
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  width="16"
                                  height="16"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  className="lucide lucide-x"
                                >
                                  <path d="M18 6 6 18" />
                                  <path d="m6 6 12 12" />
                                </svg>
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
              
              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={submitMutation.isPending}
                  className="w-full md:w-auto"
                  size="lg"
                >
                  {submitMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    "Submit Job Request"
                  )}
                </Button>
              </div>
            </form>
          </Form>
        </div>
      </main>
      
      <Footer />
    </div>
  );
}