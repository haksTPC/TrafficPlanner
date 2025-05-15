import { useState, useRef, ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { MapPreview } from "./map-preview";
import { Check, Camera, Upload, Eye, EyeOff, ChevronLeft, Loader2 } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, Controller, FormProvider } from "react-hook-form";
import { jobFormSchema, type JobFormData } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";

export function MultiStepForm() {
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [jobReference, setJobReference] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const { user } = useAuth();

  const methods = useForm<JobFormData>({
    resolver: zodResolver(jobFormSchema),
    mode: "onChange",
    defaultValues: {
      companyName: "",
      abn: "",
      contactName: "",
      contactPosition: "",
      jobLocation: "",
      urgency: "",
      services: [],
      jobDescription: "",
      terms: false,
    },
  });

  const { handleSubmit, formState: { errors }, control, watch, trigger, setValue } = methods;
  const watchedValues = watch();

  const goToStep = async (step: number) => {
    // Validate current step before proceeding
    if (step > currentStep) {
      const fieldsToValidate = getFieldsForStep(currentStep);
      const isValid = await trigger(fieldsToValidate as any);
      if (!isValid) {
        toast({
          title: "Please fix the errors",
          description: "There are missing or invalid fields in the form",
          variant: "destructive",
        });
        return;
      }
    }
    
    setCurrentStep(step);
    // Scroll to top when changing steps
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const getFieldsForStep = (step: number) => {
    switch (step) {
      case 1: // Account step - but this is handled by the auth system
        return [];
      case 2: // Client step
        return ["companyName", "abn", "contactName"];
      case 3: // Job step
        return ["jobLocation", "urgency", "services", "jobDescription"];
      case 4: // Review step
        return ["terms"];
      default:
        return [];
    }
  };

  const handleTakePhoto = () => {
    if (fileInputRef.current) {
      fileInputRef.current.accept = "image/*";
      fileInputRef.current.capture = "environment";
      fileInputRef.current.click();
    }
  };

  const handleUploadFile = () => {
    if (fileInputRef.current) {
      fileInputRef.current.accept = "image/*,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
      fileInputRef.current.removeAttribute("capture");
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      if (newFiles.length + selectedFiles.length > 5) {
        toast({
          title: "Too many files",
          description: "You can only upload a maximum of 5 files",
          variant: "destructive",
        });
        return;
      }
      
      setSelectedFiles([...selectedFiles, ...newFiles]);
    }
  };

  const removeFile = (index: number) => {
    setSelectedFiles(selectedFiles.filter((_, i) => i !== index));
  };

  const onSubmit = async (data: JobFormData) => {
    try {
      setIsSubmitting(true);
      
      // Create FormData for file uploads
      const formData = new FormData();
      
      // Add all the form data
      Object.entries(data).forEach(([key, value]) => {
        if (key === 'services' && Array.isArray(value)) {
          value.forEach(service => {
            formData.append('services', service);
          });
        } else if (key !== 'terms') { // Don't send terms to the backend
          formData.append(key, value as string);
        }
      });
      
      // Add files if any
      selectedFiles.forEach(file => {
        formData.append('attachments', file);
      });
      
      // Send the request
      const response = await fetch('/api/jobs', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      
      if (!response.ok) {
        const error = await response.text();
        throw new Error(error || "Failed to submit job request");
      }
      
      const result = await response.json();
      setJobReference(result.referenceNumber);
      
      // Update step to success
      setCurrentStep(5);
      
      // Invalidate jobs cache
      queryClient.invalidateQueries({ queryKey: ['/api/jobs'] });
      
    } catch (error) {
      console.error("Error submitting form:", error);
      toast({
        title: "Submission failed",
        description: error instanceof Error ? error.message : "An error occurred during submission",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Step indicator component
  const StepIndicator = () => (
    <div className="bg-white rounded-t-lg shadow-lg p-4 mb-1">
      <div className="flex justify-between">
        <div className="flex flex-col items-center w-1/4">
          <div className={`rounded-full h-8 w-8 flex items-center justify-center ${currentStep === 1 ? 'bg-primary text-white' : (currentStep > 1 ? 'bg-success text-white' : 'bg-gray-300 text-gray-600')} font-bold`}>
            {currentStep > 1 ? <Check className="h-5 w-5" /> : "1"}
          </div>
          <span className="text-xs mt-1 text-center">Account</span>
        </div>
        <div className="flex flex-col items-center w-1/4">
          <div className={`rounded-full h-8 w-8 flex items-center justify-center ${currentStep === 2 ? 'bg-primary text-white' : (currentStep > 2 ? 'bg-success text-white' : 'bg-gray-300 text-gray-600')} font-bold`}>
            {currentStep > 2 ? <Check className="h-5 w-5" /> : "2"}
          </div>
          <span className="text-xs mt-1 text-center">Client</span>
        </div>
        <div className="flex flex-col items-center w-1/4">
          <div className={`rounded-full h-8 w-8 flex items-center justify-center ${currentStep === 3 ? 'bg-primary text-white' : (currentStep > 3 ? 'bg-success text-white' : 'bg-gray-300 text-gray-600')} font-bold`}>
            {currentStep > 3 ? <Check className="h-5 w-5" /> : "3"}
          </div>
          <span className="text-xs mt-1 text-center">Job</span>
        </div>
        <div className="flex flex-col items-center w-1/4">
          <div className={`rounded-full h-8 w-8 flex items-center justify-center ${currentStep === 4 ? 'bg-primary text-white' : (currentStep > 4 ? 'bg-success text-white' : 'bg-gray-300 text-gray-600')} font-bold`}>
            {currentStep > 4 ? <Check className="h-5 w-5" /> : "4"}
          </div>
          <span className="text-xs mt-1 text-center">Review</span>
        </div>
      </div>
      <div className="mt-2 h-2 bg-gray-200 rounded-full">
        <div 
          className="h-full bg-primary rounded-full" 
          style={{ width: currentStep === 5 ? '100%' : `${(currentStep - 1) * 33.33}%` }}
        />
      </div>
    </div>
  );

  return (
    <div className="max-w-3xl w-full mx-auto px-4 sm:px-6 pb-20 -mt-6">
      {currentStep < 5 && <StepIndicator />}
      
      <div className="bg-white rounded-b-lg shadow-lg p-6">
        <FormProvider {...methods}>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {/* Step 1: Account Information - Already handled by auth system */}
            {currentStep === 1 && (
              <div className="space-y-4">
                <div className="text-secondary font-heading font-semibold text-xl mb-4">
                  Account Information
                </div>
                
                <div>
                  <Label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                    Email Address <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="your@email.com"
                    className="form-input w-full"
                    value={user?.email}
                    disabled
                  />
                  <p className="mt-1 text-xs text-gray-500">We'll send your quote confirmation here</p>
                </div>

                <div className="pt-4">
                  <Button
                    type="button"
                    onClick={() => goToStep(2)}
                    className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-3 px-6 rounded-md shadow transition-colors"
                  >
                    Continue to Client Details
                  </Button>
                </div>
              </div>
            )}

            {/* Step 2: Client Information */}
            {currentStep === 2 && (
              <div className="space-y-4">
                <div className="text-secondary font-heading font-semibold text-xl mb-4">
                  Client Information
                </div>
                
                <div>
                  <Label htmlFor="companyName" className="block text-sm font-medium text-gray-700 mb-1">
                    Company Name <span className="text-destructive">*</span>
                  </Label>
                  <Controller
                    name="companyName"
                    control={control}
                    render={({ field }) => (
                      <Input
                        id="companyName"
                        placeholder="ABC Constructions"
                        className="form-input w-full"
                        {...field}
                      />
                    )}
                  />
                  {errors.companyName && (
                    <p className="mt-1 text-xs text-destructive">{errors.companyName.message}</p>
                  )}
                </div>

                <div>
                  <Label htmlFor="abn" className="block text-sm font-medium text-gray-700 mb-1">
                    ABN <span className="text-destructive">*</span>
                  </Label>
                  <Controller
                    name="abn"
                    control={control}
                    render={({ field }) => (
                      <Input
                        id="abn"
                        placeholder="XX XXX XXX XXX"
                        className="form-input w-full"
                        {...field}
                      />
                    )}
                  />
                  {errors.abn && (
                    <p className="mt-1 text-xs text-destructive">{errors.abn.message}</p>
                  )}
                </div>

                <div>
                  <Label htmlFor="contactName" className="block text-sm font-medium text-gray-700 mb-1">
                    Contact Name <span className="text-destructive">*</span>
                  </Label>
                  <Controller
                    name="contactName"
                    control={control}
                    render={({ field }) => (
                      <Input
                        id="contactName"
                        placeholder="John Smith"
                        className="form-input w-full"
                        {...field}
                      />
                    )}
                  />
                  {errors.contactName && (
                    <p className="mt-1 text-xs text-destructive">{errors.contactName.message}</p>
                  )}
                </div>

                <div>
                  <Label htmlFor="contactPosition" className="block text-sm font-medium text-gray-700 mb-1">
                    Position
                  </Label>
                  <Controller
                    name="contactPosition"
                    control={control}
                    render={({ field }) => (
                      <Input
                        id="contactPosition"
                        placeholder="Project Manager"
                        className="form-input w-full"
                        {...field}
                      />
                    )}
                  />
                </div>

                <div className="pt-4 flex space-x-3">
                  <Button
                    type="button"
                    onClick={() => goToStep(1)}
                    className="w-1/3 bg-gray-200 hover:bg-gray-300 text-gray-800 font-medium py-3 px-6 rounded-md shadow transition-colors"
                    variant="secondary"
                  >
                    <ChevronLeft className="h-4 w-4 mr-1" />
                    Back
                  </Button>
                  <Button
                    type="button"
                    onClick={() => goToStep(3)}
                    className="w-2/3 bg-primary hover:bg-primary/90 text-white font-bold py-3 px-6 rounded-md shadow transition-colors"
                  >
                    Continue to Job Details
                  </Button>
                </div>
              </div>
            )}

            {/* Step 3: Job Information */}
            {currentStep === 3 && (
              <div className="space-y-4">
                <div className="text-secondary font-heading font-semibold text-xl mb-4">
                  Job Information
                </div>
                
                <div>
                  <Label htmlFor="jobLocation" className="block text-sm font-medium text-gray-700 mb-1">
                    Job Location <span className="text-destructive">*</span>
                  </Label>
                  <div className="flex">
                    <Controller
                      name="jobLocation"
                      control={control}
                      render={({ field }) => (
                        <Input
                          id="jobLocation"
                          placeholder="123 Main Street, Sydney NSW 2000"
                          className="form-input w-full rounded-r-none"
                          {...field}
                        />
                      )}
                    />
                    <Button
                      type="button"
                      className="bg-secondary hover:bg-secondary/90 text-white px-3 rounded-l-none"
                      onClick={() => {
                        // This would typically open a map picker or use geolocation
                        // For now just a placeholder
                        toast({
                          title: "Location Picker",
                          description: "Map picker would open here in a production app",
                        });
                      }}
                    >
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
                      >
                        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                        <circle cx="12" cy="10" r="3"></circle>
                      </svg>
                    </Button>
                  </div>
                  {errors.jobLocation && (
                    <p className="mt-1 text-xs text-destructive">{errors.jobLocation.message}</p>
                  )}
                  
                  <MapPreview address={watchedValues.jobLocation} />
                </div>

                <div>
                  <Label htmlFor="urgency" className="block text-sm font-medium text-gray-700 mb-1">
                    Urgency <span className="text-destructive">*</span>
                  </Label>
                  <Controller
                    name="urgency"
                    control={control}
                    render={({ field }) => (
                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select urgency" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="standard">Standard (3-5 business days)</SelectItem>
                          <SelectItem value="urgent">Urgent (1-2 business days)</SelectItem>
                          <SelectItem value="emergency">Emergency (24 hours)</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errors.urgency && (
                    <p className="mt-1 text-xs text-destructive">{errors.urgency.message}</p>
                  )}
                </div>

                <div>
                  <Label className="block text-sm font-medium text-gray-700 mb-2">
                    Services Required <span className="text-destructive">*</span>
                  </Label>
                  <div className="space-y-2">
                    <div className="flex items-start">
                      <Controller
                        name="services"
                        control={control}
                        render={({ field }) => (
                          <Checkbox
                            id="trafficManagement"
                            checked={field.value?.includes('trafficManagement')}
                            onCheckedChange={(checked) => {
                              const currentServices = field.value || [];
                              if (checked) {
                                field.onChange([...currentServices, 'trafficManagement']);
                              } else {
                                field.onChange(currentServices.filter(value => value !== 'trafficManagement'));
                              }
                            }}
                            className="h-5 w-5 text-primary rounded mt-0.5"
                          />
                        )}
                      />
                      <Label htmlFor="trafficManagement" className="ml-2 block text-sm text-gray-700">
                        Traffic Management
                      </Label>
                    </div>
                    <div className="flex items-start">
                      <Controller
                        name="services"
                        control={control}
                        render={({ field }) => (
                          <Checkbox
                            id="trafficControl"
                            checked={field.value?.includes('trafficControl')}
                            onCheckedChange={(checked) => {
                              const currentServices = field.value || [];
                              if (checked) {
                                field.onChange([...currentServices, 'trafficControl']);
                              } else {
                                field.onChange(currentServices.filter(value => value !== 'trafficControl'));
                              }
                            }}
                            className="h-5 w-5 text-primary rounded mt-0.5"
                          />
                        )}
                      />
                      <Label htmlFor="trafficControl" className="ml-2 block text-sm text-gray-700">
                        Traffic Control
                      </Label>
                    </div>
                    <div className="flex items-start">
                      <Controller
                        name="services"
                        control={control}
                        render={({ field }) => (
                          <Checkbox
                            id="trafficGuidance"
                            checked={field.value?.includes('trafficGuidance')}
                            onCheckedChange={(checked) => {
                              const currentServices = field.value || [];
                              if (checked) {
                                field.onChange([...currentServices, 'trafficGuidance']);
                              } else {
                                field.onChange(currentServices.filter(value => value !== 'trafficGuidance'));
                              }
                            }}
                            className="h-5 w-5 text-primary rounded mt-0.5"
                          />
                        )}
                      />
                      <Label htmlFor="trafficGuidance" className="ml-2 block text-sm text-gray-700">
                        Traffic Guidance Scheme
                      </Label>
                    </div>
                    <div className="flex items-start">
                      <Controller
                        name="services"
                        control={control}
                        render={({ field }) => (
                          <Checkbox
                            id="pedestrianManagement"
                            checked={field.value?.includes('pedestrianManagement')}
                            onCheckedChange={(checked) => {
                              const currentServices = field.value || [];
                              if (checked) {
                                field.onChange([...currentServices, 'pedestrianManagement']);
                              } else {
                                field.onChange(currentServices.filter(value => value !== 'pedestrianManagement'));
                              }
                            }}
                            className="h-5 w-5 text-primary rounded mt-0.5"
                          />
                        )}
                      />
                      <Label htmlFor="pedestrianManagement" className="ml-2 block text-sm text-gray-700">
                        Pedestrian Management
                      </Label>
                    </div>
                  </div>
                  {errors.services && (
                    <p className="mt-1 text-xs text-destructive">{errors.services.message}</p>
                  )}
                </div>

                <div>
                  <Label htmlFor="jobDescription" className="block text-sm font-medium text-gray-700 mb-1">
                    Job Description <span className="text-destructive">*</span>
                  </Label>
                  <Controller
                    name="jobDescription"
                    control={control}
                    render={({ field }) => (
                      <Textarea
                        id="jobDescription"
                        rows={3}
                        placeholder="Briefly describe what you need..."
                        className="form-textarea w-full"
                        {...field}
                      />
                    )}
                  />
                  {errors.jobDescription && (
                    <p className="mt-1 text-xs text-destructive">{errors.jobDescription.message}</p>
                  )}
                </div>

                <div>
                  <Label className="block text-sm font-medium text-gray-700 mb-2">
                    Job Photos/Documents
                  </Label>
                  
                  <div className="border-2 border-dashed border-gray-300 rounded-md p-4 text-center">
                    {selectedFiles.length > 0 ? (
                      <div className="space-y-2">
                        <p className="text-sm font-medium">Selected Files:</p>
                        <ul className="space-y-1 text-sm text-left">
                          {selectedFiles.map((file, index) => (
                            <li key={index} className="flex justify-between items-center">
                              <span className="truncate max-w-[240px]">{file.name}</span>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="text-destructive"
                                onClick={() => removeFile(index)}
                              >
                                Remove
                              </Button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="32"
                          height="32"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="mx-auto text-gray-400"
                        >
                          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
                          <circle cx="12" cy="13" r="4"></circle>
                        </svg>
                        <p className="text-sm text-gray-500">Add photos or documents</p>
                      </div>
                    )}
                    
                    <div className="mt-4 flex justify-center space-x-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="inline-flex items-center px-4 py-2"
                        onClick={handleTakePhoto}
                      >
                        <Camera className="h-4 w-4 mr-2" />
                        Take Photo
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="inline-flex items-center px-4 py-2"
                        onClick={handleUploadFile}
                      >
                        <Upload className="h-4 w-4 mr-2" />
                        Upload File
                      </Button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        className="hidden"
                        onChange={handleFileChange}
                        multiple
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 flex space-x-3">
                  <Button
                    type="button"
                    onClick={() => goToStep(2)}
                    className="w-1/3 bg-gray-200 hover:bg-gray-300 text-gray-800 font-medium py-3 px-6 rounded-md shadow transition-colors"
                    variant="secondary"
                  >
                    <ChevronLeft className="h-4 w-4 mr-1" />
                    Back
                  </Button>
                  <Button
                    type="button"
                    onClick={() => goToStep(4)}
                    className="w-2/3 bg-primary hover:bg-primary/90 text-white font-bold py-3 px-6 rounded-md shadow transition-colors"
                  >
                    Review Request
                  </Button>
                </div>
              </div>
            )}

            {/* Step 4: Review & Submit */}
            {currentStep === 4 && (
              <div className="space-y-4">
                <div className="text-secondary font-heading font-semibold text-xl mb-4">
                  Review & Submit
                </div>
                
                <div className="space-y-4">
                  {/* Account Summary */}
                  <div className="bg-accent p-4 rounded-md border border-gray-200">
                    <h3 className="font-medium text-sm text-gray-700 mb-2">Account Information</h3>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div className="text-gray-500">Email:</div>
                      <div className="font-medium">{user?.email}</div>
                      <div className="text-gray-500">Phone:</div>
                      <div className="font-medium">{user?.phone}</div>
                    </div>
                  </div>

                  {/* Client Summary */}
                  <div className="bg-accent p-4 rounded-md border border-gray-200">
                    <h3 className="font-medium text-sm text-gray-700 mb-2">Client Information</h3>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div className="text-gray-500">Company:</div>
                      <div className="font-medium">{watchedValues.companyName}</div>
                      <div className="text-gray-500">ABN:</div>
                      <div className="font-medium">{watchedValues.abn}</div>
                      <div className="text-gray-500">Contact:</div>
                      <div className="font-medium">{watchedValues.contactName}</div>
                      <div className="text-gray-500">Position:</div>
                      <div className="font-medium">{watchedValues.contactPosition || 'N/A'}</div>
                    </div>
                  </div>

                  {/* Job Summary */}
                  <div className="bg-accent p-4 rounded-md border border-gray-200">
                    <h3 className="font-medium text-sm text-gray-700 mb-2">Job Information</h3>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div className="text-gray-500">Location:</div>
                      <div className="font-medium">{watchedValues.jobLocation}</div>
                      <div className="text-gray-500">Urgency:</div>
                      <div className="font-medium">
                        {watchedValues.urgency === 'standard' && 'Standard (3-5 business days)'}
                        {watchedValues.urgency === 'urgent' && 'Urgent (1-2 business days)'}
                        {watchedValues.urgency === 'emergency' && 'Emergency (24 hours)'}
                      </div>
                      <div className="text-gray-500">Services:</div>
                      <div className="font-medium">
                        {watchedValues.services?.map(service => {
                          if (service === 'trafficManagement') return 'Traffic Management';
                          if (service === 'trafficControl') return 'Traffic Control';
                          if (service === 'trafficGuidance') return 'Traffic Guidance Scheme';
                          if (service === 'pedestrianManagement') return 'Pedestrian Management';
                          return service;
                        }).join(', ')}
                      </div>
                    </div>
                    <div className="mt-2">
                      <div className="text-gray-500 text-sm">Description:</div>
                      <div className="text-sm mt-1">
                        {watchedValues.jobDescription}
                      </div>
                    </div>
                    {selectedFiles.length > 0 && (
                      <div className="mt-2">
                        <div className="text-gray-500 text-sm">Attachments:</div>
                        <div className="text-sm mt-1">
                          {selectedFiles.map((file, index) => (
                            <div key={index}>{file.name}</div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Terms & Conditions */}
                  <div className="flex items-start">
                    <Controller
                      name="terms"
                      control={control}
                      render={({ field }) => (
                        <Checkbox
                          id="terms"
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          className="h-5 w-5 text-primary rounded mt-0.5"
                        />
                      )}
                    />
                    <Label htmlFor="terms" className="ml-2 block text-sm text-gray-700">
                      I agree to the <a href="#" className="text-primary hover:text-primary/80">Terms and Conditions</a> and <a href="#" className="text-primary hover:text-primary/80">Privacy Policy</a>
                    </Label>
                  </div>
                  {errors.terms && (
                    <p className="text-xs text-destructive">{errors.terms.message}</p>
                  )}

                  <div className="pt-4 flex space-x-3">
                    <Button
                      type="button"
                      onClick={() => goToStep(3)}
                      className="w-1/3 bg-gray-200 hover:bg-gray-300 text-gray-800 font-medium py-3 px-6 rounded-md shadow transition-colors"
                      variant="secondary"
                    >
                      <ChevronLeft className="h-4 w-4 mr-1" />
                      Back
                    </Button>
                    <Button
                      type="submit"
                      className="w-2/3 bg-primary hover:bg-primary/90 text-white font-bold py-3 px-6 rounded-md shadow transition-colors"
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Submitting...
                        </>
                      ) : (
                        "Submit Request"
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Step 5: Success Message */}
            {currentStep === 5 && (
              <div className="text-center py-8">
                <div className="mx-auto w-16 h-16 bg-success rounded-full flex items-center justify-center mb-4">
                  <Check className="text-white text-2xl" />
                </div>
                <h2 className="text-2xl font-heading font-bold text-secondary mb-2">Request Submitted!</h2>
                <p className="text-gray-600 mb-6">Your traffic management request has been received. We'll contact you shortly with a quote.</p>
                <div className="bg-accent p-4 rounded-md border border-gray-200 mb-6">
                  <div className="text-sm text-gray-700">
                    <p className="font-medium">Reference Number:</p>
                    <p className="text-lg font-bold text-primary">{jobReference}</p>
                  </div>
                </div>
                <Button
                  type="button"
                  onClick={() => window.location.href = '/'}
                  className="bg-secondary hover:bg-secondary/90 text-white font-bold py-3 px-6 rounded-md shadow transition-colors inline-flex items-center"
                >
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
                    className="mr-2"
                  >
                    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
                    <polyline points="9 22 9 12 15 12 15 22"></polyline>
                  </svg>
                  Return to Dashboard
                </Button>
              </div>
            )}
          </form>
        </FormProvider>
      </div>
    </div>
  );
}
