import React from "react";

interface BrandLogoProps {
  size?: number;
  className?: string;
}

/**
 * Displays the original Night Life Sports Club emblem untouched and undistorted.
 */
export function BrandLogo({ size = 48, className = "" }: BrandLogoProps) {
  return (
    <div
      data-protected-media
      className={`relative shrink-0 rounded-full overflow-hidden bg-white border-2 border-[#E0C040] shadow-md select-none ${className}`}
      style={{ width: size, height: size }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/night-life-logo.jpg"
        alt="Night Life Sports Club Official Logo"
        draggable={false}
        className="w-full h-full object-cover"
      />
    </div>
  );
}
