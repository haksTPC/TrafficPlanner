import logoSrc from "../assets/tpc-logo.svg";

export function Logo() {
  return (
    <div className="flex items-center">
      <img 
        src={logoSrc} 
        alt="The Traffic Plans Company" 
        className="h-10 md:h-12" 
      />
    </div>
  );
}
