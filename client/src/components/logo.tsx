// Import the logo image
import logoImage from '@assets/TPC_MASTER LOGO_SML.jpg';

export function Logo() {
  return (
    <div className="flex items-center">
      <img 
        src={logoImage} 
        alt="The Traffic Plans Company" 
        className="h-12 w-12 rounded"
      />
    </div>
  );
}
