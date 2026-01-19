import React, { useState, useEffect } from 'react';
import { Award } from 'lucide-react';

interface IPFSImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackClassName?: string;
}

const IPFSImage: React.FC<IPFSImageProps> = ({ 
  src, 
  alt, 
  className = '', 
  fallbackClassName = 'w-full h-full flex items-center justify-center' 
}) => {
  const [currentGatewayIndex, setCurrentGatewayIndex] = useState(0);
  const [imageError, setImageError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  console.log('IPFSImage component - src:', src);

  // Generate fallback gateway URLs
  const getGatewayUrls = (ipfsUrl: string) => {
    if (!ipfsUrl) return [];
    
    // Extract CID from IPFS URL or return as-is if not IPFS
    const cidMatch = ipfsUrl.match(/ipfs:\/\/(.+)/) || ipfsUrl.match(/\/ipfs\/(.+)/);
    const cid = cidMatch ? cidMatch[1] : ipfsUrl;
    
    // Multiple gateways for fallback
    return [
      `https://gateway.pinata.cloud/ipfs/${cid}`,
      `https://ipfs.io/ipfs/${cid}`,
      `https://cloudflare-ipfs.com/ipfs/${cid}`,
      `https://dweb.link/ipfs/${cid}`,
    ];
  };

  const gateways = src ? getGatewayUrls(src) : [];
  const currentSrc = gateways[currentGatewayIndex] || src;

  console.log('IPFSImage component - gateways:', gateways);
  console.log('IPFSImage component - currentSrc:', currentSrc);

  const handleImageError = () => {
    console.error(`Failed to load image from gateway: ${currentSrc}`);
    
    // Try next gateway
    if (currentGatewayIndex < gateways.length - 1) {
      setCurrentGatewayIndex(currentGatewayIndex + 1);
    } else {
      // All gateways failed, show fallback
      setImageError(true);
      setIsLoading(false);
    }
  };

  const handleImageLoad = () => {
    console.log(`Image loaded successfully from gateway: ${currentSrc}`);
    setImageError(false);
    setIsLoading(false);
  };

  // Reset state when src changes
  useEffect(() => {
    setCurrentGatewayIndex(0);
    setImageError(false);
    setIsLoading(true);
  }, [src]);

  // Handle cached images - check if image is already loaded
  useEffect(() => {
    if (!currentSrc) return;

    const img = new Image();
    img.onload = () => {
      console.log(`Image already cached: ${currentSrc}`);
      setIsLoading(false);
    };
    img.onerror = () => {
      console.log(`Image not cached, will load normally: ${currentSrc}`);
    };
    img.src = currentSrc;
  }, [currentSrc]);

  if (!src) {
    return (
      <div className={fallbackClassName}>
        <Award className="w-16 h-16 text-gray-600" />
      </div>
    );
  }

  if (imageError) {
    return (
      <div className={fallbackClassName}>
        <Award className="w-16 h-16 text-gray-600" />
      </div>
    );
  }

  return (
    <div className={`relative ${className}`}>
      {isLoading && (
        <div className={`absolute inset-0 ${fallbackClassName}`}>
          <div className="animate-pulse">
            <Award className="w-16 h-16 text-gray-600" />
          </div>
        </div>
      )}
      <img
        src={currentSrc}
        alt={alt}
        className={`w-full h-full ${isLoading ? 'opacity-0' : 'opacity-100'} transition-opacity duration-300`}
        onError={handleImageError}
        onLoad={handleImageLoad}
      />
    </div>
  );
};

export default IPFSImage;
