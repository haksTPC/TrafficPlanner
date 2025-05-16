export function Logo() {
  return (
    <div className="flex items-center">
      <div 
        className="h-12 w-12 rounded overflow-hidden bg-primary"
        style={{
          backgroundColor: "#FF8500", // Exact orange from logo
          display: "flex",
          alignItems: "center",
          justifyContent: "center"
        }}
      >
        <div className="text-white font-bold text-sm">TPC</div>
      </div>
      <div className="ml-2 font-heading font-bold text-sm sm:text-lg leading-tight">
        THE TRAFFIC<br />PLANS COMPANY
      </div>
    </div>
  );
}
