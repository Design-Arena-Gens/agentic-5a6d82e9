export const metadata = {
  title: "Mindcraft 3D",
  description: "Voxel building game in the browser"
};

import "./globals.css";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
