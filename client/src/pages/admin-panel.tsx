import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Job } from "@shared/schema";
import { format } from "date-fns";
import {
  ArrowDown,
  ArrowUp,
  Download,
  FileUp,
  Search,
  Loader2
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

export default function AdminPanel() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [sortField, setSortField] = useState<keyof Job>("createdAt");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [isUpdateDialogOpen, setIsUpdateDialogOpen] = useState(false);
  const [newStatus, setNewStatus] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  
  // Fetch all jobs (admin only)
  const { data: jobs = [], isLoading } = useQuery<Job[]>({
    queryKey: ["/api/admin/jobs"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/admin/jobs");
      return await res.json();
    },
    enabled: !!(user && user.role === "admin"),
  });

  // Update job status mutation
  const updateJobMutation = useMutation({
    mutationFn: async ({ id, status, fileUrl }: { id: number; status: string; fileUrl?: string }) => {
      const data: any = { status };
      if (fileUrl) data.fileUrl = fileUrl;
      
      const res = await apiRequest("PATCH", `/api/admin/jobs/${id}`, data);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/jobs"] });
      toast({
        title: "Success",
        description: "Job updated successfully",
      });
      setIsUpdateDialogOpen(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: `Failed to update job: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  // Handle job update
  const handleUpdateJob = () => {
    if (!selectedJob || !newStatus) return;
    
    updateJobMutation.mutate({
      id: selectedJob.id,
      status: newStatus,
      fileUrl: fileUrl || undefined,
    });
  };

  // Open update dialog
  const openUpdateDialog = (job: Job) => {
    setSelectedJob(job);
    setNewStatus(job.status);
    setFileUrl(job.fileUrl || "");
    setIsUpdateDialogOpen(true);
  };

  // Format date
  const formatDate = (date: Date | null | string) => {
    if (!date) return "";
    return format(new Date(date), "MMM d, yyyy h:mm a");
  };

  // Filter jobs based on search term
  const filteredJobs = jobs.filter((job) => {
    if (!searchTerm) return true;
    
    const searchLower = searchTerm.toLowerCase();
    return (
      job.referenceNumber?.toLowerCase().includes(searchLower) ||
      job.jobLocation.toLowerCase().includes(searchLower) ||
      job.status.toLowerCase().includes(searchLower) ||
      job.services.some(service => service.toLowerCase().includes(searchLower))
    );
  });

  // Sort jobs
  const sortedJobs = [...filteredJobs].sort((a, b) => {
    let aValue = a[sortField];
    let bValue = b[sortField];
    
    // Handle dates
    if (sortField === "createdAt" || sortField === "updatedAt") {
      aValue = aValue ? new Date(aValue).getTime() : 0;
      bValue = bValue ? new Date(bValue).getTime() : 0;
    }
    
    // Handle string values
    if (typeof aValue === "string" && typeof bValue === "string") {
      return sortDirection === "asc" 
        ? aValue.localeCompare(bValue) 
        : bValue.localeCompare(aValue);
    }
    
    // Handle numbers and other values
    if (sortDirection === "asc") {
      return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
    } else {
      return bValue < aValue ? -1 : bValue > aValue ? 1 : 0;
    }
  });

  // Handle sort change
  const handleSort = (field: keyof Job) => {
    if (field === sortField) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  // Render sort icon
  const getSortIcon = (field: keyof Job) => {
    if (sortField !== field) return null;
    return sortDirection === "asc" ? (
      <ArrowUp className="inline ml-1 w-4 h-4" />
    ) : (
      <ArrowDown className="inline ml-1 w-4 h-4" />
    );
  };

  // Get status badge color
  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case "pending":
        return "bg-yellow-100 text-yellow-800";
      case "in progress":
        return "bg-blue-100 text-blue-800";
      case "completed":
        return "bg-green-100 text-green-800";
      case "cancelled":
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  if (user?.role !== "admin") {
    return (
      <div className="container mx-auto py-10 text-center">
        <h1 className="text-2xl font-bold mb-4">Admin Panel</h1>
        <p>You do not have permission to access this page.</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8">
      <h1 className="text-2xl font-bold mb-6">Admin Panel</h1>
      
      <div className="mb-6 flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
          <Input
            placeholder="Search jobs..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>
      
      {isLoading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
        </div>
      ) : (
        <div className="border rounded-md overflow-hidden">
          <Table>
            <TableCaption>
              {filteredJobs.length} jobs found
            </TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead 
                  className="cursor-pointer" 
                  onClick={() => handleSort("referenceNumber")}
                >
                  Reference {getSortIcon("referenceNumber")}
                </TableHead>
                <TableHead 
                  className="cursor-pointer"
                  onClick={() => handleSort("createdAt")}
                >
                  Date {getSortIcon("createdAt")}
                </TableHead>
                <TableHead 
                  className="cursor-pointer"
                  onClick={() => handleSort("jobLocation")}
                >
                  Location {getSortIcon("jobLocation")}
                </TableHead>
                <TableHead>Services</TableHead>
                <TableHead 
                  className="cursor-pointer"
                  onClick={() => handleSort("urgency")}
                >
                  Urgency {getSortIcon("urgency")}
                </TableHead>
                <TableHead 
                  className="cursor-pointer"
                  onClick={() => handleSort("status")}
                >
                  Status {getSortIcon("status")}
                </TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedJobs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-10">
                    No jobs found
                  </TableCell>
                </TableRow>
              ) : (
                sortedJobs.map((job) => (
                  <TableRow key={job.id}>
                    <TableCell>{job.referenceNumber}</TableCell>
                    <TableCell>{formatDate(job.createdAt)}</TableCell>
                    <TableCell>{job.jobLocation}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {job.services.map((service, i) => (
                          <span
                            key={i}
                            className="bg-orange-100 text-orange-800 text-xs px-2 py-0.5 rounded"
                          >
                            {service}
                          </span>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="capitalize">{job.urgency}</span>
                    </TableCell>
                    <TableCell>
                      <span
                        className={`px-2 py-1 rounded-full text-xs ${getStatusColor(
                          job.status
                        )}`}
                      >
                        {job.status}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openUpdateDialog(job)}
                        >
                          Update
                        </Button>
                        {job.fileUrl && (
                          <Button variant="ghost" size="sm" asChild>
                            <a href={job.fileUrl} target="_blank" rel="noopener noreferrer">
                              <Download className="h-4 w-4" />
                            </a>
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}
      
      {/* Update Job Dialog */}
      <Dialog open={isUpdateDialogOpen} onOpenChange={setIsUpdateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Job {selectedJob?.referenceNumber}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <label className="text-right">Status</label>
              <Select
                value={newStatus}
                onValueChange={setNewStatus}
              >
                <SelectTrigger className="col-span-3">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="in progress">In Progress</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <label className="text-right">File URL</label>
              <div className="col-span-3 flex gap-2">
                <Input
                  placeholder="URL to completed plan file"
                  value={fileUrl}
                  onChange={(e) => setFileUrl(e.target.value)}
                />
                {fileUrl && (
                  <Button variant="ghost" size="icon" asChild>
                    <a href={fileUrl} target="_blank" rel="noopener noreferrer">
                      <FileUp className="h-4 w-4" />
                    </a>
                  </Button>
                )}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsUpdateDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleUpdateJob} disabled={updateJobMutation.isPending}>
              {updateJobMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}