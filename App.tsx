import React, { useState, useCallback, useRef } from 'react';
import { removeBackground } from './services/geminiService';

// --- State & Type Definitions ---
interface ImageFile {
  file: File;
  originalDataUrl: string;
  processedDataUrl: string | null;
  filename: string;
}

// --- Helper Functions ---
const fileToDataUrl = (file: File): Promise<{ dataUrl: string; base64: string; mimeType: string }> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = reader.result as string;
      const mimeType = dataUrl.substring(dataUrl.indexOf(':') + 1, dataUrl.indexOf(';'));
      const base64 = dataUrl.split(',')[1];
      resolve({ dataUrl, base64, mimeType });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

const getNewFilename = (originalName: string): string => {
  const nameWithoutExtension = originalName.split('.').slice(0, -1).join('.');
  return `${nameWithoutExtension}_bgremoved.png`;
};

// --- SVG Icons ---
const PhotoIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Zm10.5-11.25h.008v.008h-.008V8.25Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" />
  </svg>
);

const DownloadIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
    </svg>
);

const ArrowPathIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 11.667 0l3.181-3.183m-4.991-2.696v4.992h-4.992m0 0-3.181-3.183a8.25 8.25 0 0 1 11.667 0l3.181 3.183" />
    </svg>
);

// --- UI Components ---
const Header = () => (
    <header className="text-center my-8">
      <h1 className="text-4xl md:text-5xl font-bold text-white tracking-tight">AI Background Remover</h1>
      <p className="mt-4 text-lg text-gray-400">Upload one or more images and let AI seamlessly remove the backgrounds for you.</p>
    </header>
);

const Loader: React.FC<{ message: string }> = ({ message }) => (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex flex-col items-center justify-center z-50">
        <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-500"></div>
        <p className="text-white text-xl mt-6 font-semibold">{message}</p>
    </div>
);

interface FileUploadAreaProps {
  onFileSelect: (files: FileList) => void;
}

const FileUploadArea: React.FC<FileUploadAreaProps> = ({ onFileSelect }) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFileSelect(e.dataTransfer.files);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFileSelect(e.target.files);
    }
  };
  
  const handleBrowseClick = () => {
    inputRef.current?.click();
  }

  return (
      <div 
        className="w-full max-w-2xl mx-auto mt-8 p-8 border-2 border-dashed border-gray-600 rounded-2xl text-center cursor-pointer hover:border-blue-500 hover:bg-gray-800 transition-all duration-300"
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={handleBrowseClick}
      >
        <input
          type="file"
          ref={inputRef}
          onChange={handleFileChange}
          accept="image/*"
          className="hidden"
          multiple
        />
        <PhotoIcon className="mx-auto h-16 w-16 text-gray-500" />
        <p className="mt-4 text-xl font-semibold text-gray-300">Drag & drop your image(s) here</p>
        <p className="mt-2 text-gray-500">or <span className="text-blue-400 font-medium">browse files</span></p>
      </div>
  );
};

interface ImageResultsGridProps {
    images: ImageFile[];
}
const ImageResultsGrid: React.FC<ImageResultsGridProps> = ({ images }) => {
    const checkeredBg = "bg-[url('data:image/svg+xml,%3csvg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 32 32\" width=\"32\" height=\"32\" fill=\"none\"%3e%3cpath d=\"M0 0h16v16H0z\" fill=\"%234b5563\"/%3e%3cpath d=\"M16 16h16v16H16z\" fill=\"%234b5563\"/%3e%3c/svg%3e')] bg-repeat";

    const handleDownload = (processedUrl: string | null, filename: string) => {
        if (!processedUrl) return;
        const link = document.createElement('a');
        link.href = processedUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mt-12">
            {images.map((image, index) => (
                <div key={index} className="bg-gray-800 p-3 rounded-lg shadow-lg flex flex-col gap-3">
                    <div className="relative bg-gray-700 rounded-md">
                         <img src={image.originalDataUrl} alt={`Original ${index + 1}`} className="w-full h-auto object-contain rounded-md aspect-square" />
                    </div>
                    <div className={`relative ${checkeredBg} rounded-md`}>
                        {image.processedDataUrl ? (
                            <img src={image.processedDataUrl} alt={`Processed ${index + 1}`} className="w-full h-auto object-contain aspect-square" />
                        ) : (
                            <div className="w-full aspect-square flex items-center justify-center bg-gray-700/50 rounded-md">
                                <p className="text-gray-400">Not processed</p>
                            </div>
                        )}
                    </div>
                    {image.processedDataUrl && (
                        <button
                          onClick={() => handleDownload(image.processedDataUrl, image.filename)}
                          className="w-full mt-auto flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-lg text-md transition-colors duration-300 focus:outline-none focus:ring-4 focus:ring-green-400 focus:ring-opacity-50"
                        >
                          <DownloadIcon className="w-5 h-5" />
                          Download
                        </button>
                    )}
                </div>
            ))}
        </div>
    );
};


// --- Main App Component ---
const App: React.FC = () => {
  const [images, setImages] = useState<ImageFile[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileSelect = useCallback(async (files: FileList) => {
    if (!files || files.length === 0) return;
    setIsLoading(true);
    setError(null);
    setImages([]);
    
    try {
      const newImagesPromises = Array.from(files).map(async (file) => {
        if (!file.type.startsWith('image/')) {
          console.warn(`Skipping non-image file: ${file.name}`);
          return null;
        }
        const { dataUrl } = await fileToDataUrl(file);
        return {
          file,
          originalDataUrl: dataUrl,
          processedDataUrl: null,
          filename: getNewFilename(file.name)
        };
      });

      const newImages = (await Promise.all(newImagesPromises)).filter(Boolean) as ImageFile[];
       if (newImages.length === 0 && files.length > 0) {
        setError("No valid image files were selected.");
      }
      setImages(newImages);

    } catch (err) {
      setError("Failed to read files. Please try again.");
      setImages([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleRemoveBackground = useCallback(async () => {
    if (images.length === 0) return;
    setIsLoading(true);
    setError(null);
    try {
        const processingPromises = images.map(async (image) => {
            if (image.processedDataUrl) return image;
            
            const { base64, mimeType } = await fileToDataUrl(image.file);
            const resultBase64 = await removeBackground(base64, mimeType);
            return {
              ...image,
              processedDataUrl: `data:image/png;base64,${resultBase64}`
            };
        });
        const processedImages = await Promise.all(processingPromises);
        setImages(processedImages);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "An unknown error occurred during processing.";
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [images]);
  
  const handleReset = () => {
    setImages([]);
    setError(null);
    setIsLoading(false);
  };
  
  const hasUnprocessedImages = images.some(img => !img.processedDataUrl);

  return (
    <div className="bg-gray-900 min-h-screen text-gray-100 font-sans p-4 md:p-8">
      {isLoading && <Loader message={images.length > 1 ? `Processing ${images.length} images...` : "Processing your image..."} />}
      <div className="container mx-auto max-w-7xl">
        <Header />

        {error && (
            <div className="my-4 bg-red-900 border border-red-700 text-red-200 px-4 py-3 rounded-lg relative text-center max-w-2xl mx-auto" role="alert">
                <strong className="font-bold">Error: </strong>
                <span className="block sm:inline">{error}</span>
            </div>
        )}
        
        {images.length === 0 && <FileUploadArea onFileSelect={handleFileSelect} />}

        {images.length > 0 && (
          <>
            <ImageResultsGrid images={images} />

            <div className="mt-12 flex flex-col sm:flex-row items-center justify-center gap-4">
              {hasUnprocessedImages && (
                <button
                  onClick={handleRemoveBackground}
                  disabled={isLoading}
                  className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 disabled:bg-blue-900 disabled:text-gray-400 disabled:cursor-not-allowed text-white font-bold py-3 px-8 rounded-lg text-lg transition-colors duration-300 focus:outline-none focus:ring-4 focus:ring-blue-400 focus:ring-opacity-50"
                >
                  Remove Background{images.length > 1 ? `s (${images.filter(i => !i.processedDataUrl).length})` : ''}
                </button>
              )}
              
              <button
                onClick={handleReset}
                className="w-full sm:w-auto flex items-center justify-center gap-2 bg-gray-600 hover:bg-gray-700 text-white font-bold py-3 px-8 rounded-lg text-lg transition-colors duration-300 focus:outline-none focus:ring-4 focus:ring-gray-400 focus:ring-opacity-50"
              >
                <ArrowPathIcon className="w-6 h-6" />
                Start Over
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default App;
