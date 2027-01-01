import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";
import { Button } from "./ui/button";
import { Camera as CameraIcon, X, RotateCcw, ArrowRight, CheckCircle2, AlertTriangle, Upload, FileText } from "lucide-react";
import PageHeader from "./layout/PageHeader";
import { toast } from "sonner";
import { LogoLoader } from "./ui/logo-loader";
import apiClient, { MedicineScanResponse } from "@/lib/api";

interface MedicineInfo {
  name: string;
  genericName?: string;
  description?: string;
  indications?: string[];
  dosage?: {
    adult?: {
      min?: string;
      max?: string;
      unit?: string;
      frequency?: string;
    };
    pediatric?: {
      min?: string;
      max?: string;
      unit?: string;
      frequency?: string;
    };
  };
  sideEffects?: string[];
  contraindications?: string[];
  warnings?: string[];
  isPrescriptionRequired?: boolean;
}

const MedicineScanner = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [medicineInfo, setMedicineInfo] = useState<MedicineInfo | null>(null);
  const [medicineId, setMedicineId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [medicineName, setMedicineName] = useState<string>("");
  const [structuredData, setStructuredData] = useState<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  

  const takePicture = async () => {
    try {
      const image = await Camera.getPhoto({
        quality: 90,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Camera,
      });

      if (image.dataUrl) {
        setImageUrl(image.dataUrl);
        // Auto-process image with OCR to extract medicine name
        setTimeout(() => {
          processMedicineImage(image.dataUrl);
        }, 100);
      }
    } catch (error) {
      console.error("Error taking photo:", error);
      toast.error("Could not access camera. Please try again.");
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      if (dataUrl) {
        setImageUrl(dataUrl);
        // Auto-process image with OCR to extract medicine name
        setTimeout(() => {
          processMedicineImage(dataUrl);
        }, 100);
      } else {
        toast.error("Failed to load image. Please try again.");
      }
    };
    reader.onerror = () => {
      toast.error("Failed to read image file. Please try again.");
    };
    reader.readAsDataURL(file);
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const processMedicineImage = async (imageData: string, name?: string) => {
    setIsProcessing(true);
    setError(null);
    setMedicineInfo(null);

    try {
      // Extract base64 data from dataUrl
      const base64Data = imageData.split(',')[1];
      
      if (!base64Data) {
        throw new Error('Failed to extract image data. Please try again.');
      }
      
      console.log('Processing medicine image...', { hasImage: !!base64Data, hasName: !!name });
      
      // Call API to process the image and get medicine info from trusted sources
    const response = await apiClient.post<MedicineScanResponse>('/medicines/scan', {
  image: base64Data,
  useTrustedSources: true,
  medicineName: name || medicineName || undefined,
  language: i18n.language,
  scanType: 'auto'
});
      
      console.log('Medicine scan response:', response);
      
     if (response.status === 'success' && response.data?.medicine) {
  setMedicineInfo(response.data.medicine);
  setMedicineId(response.data.medicine._id || null);
  setMedicineName(""); // Clear medicine name input after successful scan
  setError(null); // Clear any previous errors
  
  // Store structured data from OCR if available
  if (response.data.structuredData) {
    setStructuredData(response.data.structuredData);
    console.log('Structured data extracted:', response.data.structuredData);
  }
        
        // Store search in user history
        try {
          await apiClient.post('/users/search-history', {
            query: response.data.medicine.name,
            type: 'image',
            resultCount: 1,
            medicineId: response.data.medicine._id
          });
        } catch (historyError) {
          console.error('Failed to save search history:', historyError);
        }
      } else {
  const errorMsg = (response as any).message || (response as any).data?.message || "Could not identify medicine...";
  setError(errorMsg);
  setMedicineInfo(null); // Clear medicine info
  setStructuredData(null); // Clear structured data
  console.error('Scan failed:', response);
}
    } catch (error: any) {
      console.error("Error processing medicine image:", error);
      const errorMessage = error?.response?.data?.message || error?.message || "An error occurred while processing the image. Please try again.";
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setIsProcessing(false);
    }
  };

 const resetScanner = () => {
  setImageUrl(null);
  setMedicineInfo(null);
  setMedicineId(null);
  setError(null);
  setMedicineName("");
  setStructuredData(null);
  if (fileInputRef.current) {
    fileInputRef.current.value = '';
  }
};

  const handleViewFullDetails = () => {
    if (medicineId) {
      navigate(`/medicines/${medicineId}?scanned=true`);
    }
  };

  const handleSearchWithName = () => {
    if (imageUrl && medicineName.trim()) {
      processMedicineImage(imageUrl, medicineName.trim());
    }
  };

  const List = ({ title, items, warn }: { title: string; items?: string[]; warn?: boolean }) =>
    items && items.length > 0 ? (
      <section className="border-t border-border py-4">
        <h3 className={`text-[1.1rem] font-bold ${warn ? "text-primary" : ""}`}>{title}</h3>
        <ul className="mt-1">
          {items.map((item, idx) => (
            <li key={idx} className="flex gap-3 py-1 text-[1rem] leading-relaxed">
              <span aria-hidden="true" className={`mt-[0.6rem] shrink-0 ${warn ? "h-1.5 w-3 rounded-full bg-primary" : "h-1.5 w-1.5 rounded-full bg-foreground/60"}`} />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>
    ) : null;

  const NameRetry = ({ onSubmit, label, disabled }: { onSubmit: () => void; label: string; disabled?: boolean }) => (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="flex gap-2"
    >
      <label htmlFor="scan-name" className="sr-only">
        {t("medicine.manualName", { defaultValue: "Medicine Name" })}
      </label>
      <input
        id="scan-name"
        type="text"
        placeholder={t("medicine.namePlaceholderShort", { defaultValue: "e.g. Dolo 650" })}
        value={medicineName}
        onChange={(e) => setMedicineName(e.target.value)}
        className="h-12 min-w-0 flex-1 rounded-xl border-[1.5px] border-input bg-card px-4 text-[1.05rem] placeholder:text-muted-foreground focus-visible:border-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30"
      />
      <Button type="submit" disabled={disabled}>
        {label}
      </Button>
    </form>
  );

  return (
    <main className="pb-nav">
      <PageHeader
        back
        title={t("medicine.scanTitle", { defaultValue: "Scan Your Medicine" })}
        subtitle={t("medicine.scannerDesc", { defaultValue: "Scan medicine packaging to get detailed information" })}
      />

      {!imageUrl ? (
        <div className="px-5 pt-6">
          <div className="relative grid aspect-[4/3] place-items-center overflow-hidden rounded-[var(--radius)] bg-shell text-shell-foreground">
            {["left-4 top-4 border-l-[3px] border-t-[3px] rounded-tl-lg", "right-4 top-4 border-r-[3px] border-t-[3px] rounded-tr-lg", "left-4 bottom-4 border-l-[3px] border-b-[3px] rounded-bl-lg", "right-4 bottom-4 border-r-[3px] border-b-[3px] rounded-br-lg"].map((c) => (
              <span key={c} aria-hidden="true" className={`absolute h-9 w-9 border-shell-active ${c}`} />
            ))}
            <div className="px-10 text-center">
              <span aria-hidden="true" className="mx-auto mb-4 flex h-14 w-40 items-center justify-center gap-2 rounded-lg border-2 border-dashed border-shell-foreground/50">
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} className="h-6 w-6 rounded-full border-2 border-shell-foreground/50" />
                ))}
              </span>
              <p className="text-[1rem] leading-snug text-primary-foreground/90">
                {t("medicine.scanGuide", { defaultValue: "Hold the strip flat with the name facing you, in good light." })}
              </p>
            </div>
          </div>

          <p className="mt-4 text-[1rem] leading-relaxed text-muted-foreground">
            {t("medicine.scanDesc", { defaultValue: "Take a photo of your medicine packaging or prescription to get detailed information" })}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <Button onClick={takePicture} size="lg">
              <CameraIcon aria-hidden="true" />
              {t("medicine.takePhoto", { defaultValue: "Take Photo" })}
            </Button>
            <Button variant="outline" onClick={triggerFileInput} size="lg">
              <Upload aria-hidden="true" />
              {t("medicine.uploadImage", { defaultValue: "Upload Image" })}
            </Button>
            <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*" className="hidden" />
          </div>
        </div>
      ) : (
        <div className="px-5 pt-5">
          <figure className="relative overflow-hidden rounded-[var(--radius)] bg-shell">
            <img src={imageUrl} alt={t("medicine.yourPhoto", { defaultValue: "Your medicine photo" })} className="h-52 w-full object-contain" />
            <button
              type="button"
              onClick={resetScanner}
              aria-label={t("medicine.removePhoto", { defaultValue: "Remove photo and start again" })}
              className="tap absolute right-2 top-2 grid place-items-center rounded-full bg-card/90 text-foreground hover:bg-card"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </figure>

          {!isProcessing && !medicineInfo && !error && (
            <div className="mt-5">
              <p className="text-[1rem] font-semibold">{t("medicine.manualName", { defaultValue: "Medicine Name" })}</p>
              <p className="mb-3 text-[0.9rem] text-muted-foreground">
                {t("medicine.manualNameDesc", { defaultValue: "If OCR couldn't detect the medicine name, enter it manually here (e.g., \"Dolo 650\", \"Crocin\")" })}
              </p>
              <NameRetry
                onSubmit={() => processMedicineImage(imageUrl, medicineName.trim() || undefined)}
                label={t("medicine.rescan", { defaultValue: "Rescan" })}
                disabled={isProcessing}
              />
            </div>
          )}

          {isProcessing && (
            <div className="grid place-items-center py-12">
              <LogoLoader size="lg" showText text={t("medicine.processing", { defaultValue: "Reading the label…" })} />
            </div>
          )}

          {error && !isProcessing && (
            <div className="mt-5 rounded-[var(--radius)] bg-primary-soft p-4">
              <p className="flex items-start gap-2 text-[1.05rem] font-bold text-primary">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                {error}
              </p>
              <p className="mt-1 text-[0.95rem] text-foreground/80">
                {t("medicine.errorDesc", { defaultValue: "You can try entering the medicine name manually" })}
              </p>
              <div className="mt-4">
                <NameRetry onSubmit={handleSearchWithName} label={t("common.search", { defaultValue: "Search" })} disabled={!medicineName.trim() || isProcessing} />
              </div>
              <Button onClick={resetScanner} variant="outline" className="mt-3 w-full">
                <RotateCcw aria-hidden="true" />
                {t("medicine.tryAgain", { defaultValue: "Try Again" })}
              </Button>
            </div>
          )}

          {medicineInfo && (
            <article className="leaf animate-fade-in mt-5 px-5 pb-4 pt-4">
              <h2 className="condensed text-[2rem] font-extrabold leading-tight">{medicineInfo.name}</h2>
              {medicineInfo.genericName && <p className="text-[1.05rem] font-semibold text-muted-foreground">{medicineInfo.genericName}</p>}
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-[0.875rem] font-bold text-accent">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {t("medicine.identified", { defaultValue: "Identified from your photo" })}
              </p>
              {medicineInfo.isPrescriptionRequired && (
                <p className="ml-2 mt-2 inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-[0.875rem] font-bold text-primary">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                  {t("medicine.prescriptionRequired", { defaultValue: "Prescription Required" })}
                </p>
              )}
              {medicineInfo.description && <p className="mt-3 text-[1rem] leading-relaxed">{medicineInfo.description}</p>}

              <Button onClick={handleViewFullDetails} size="lg" className="my-4 w-full">
                {t("medicine.viewFullDetails", { defaultValue: "View Full Details" })}
                <ArrowRight aria-hidden="true" />
              </Button>

              {medicineInfo.dosage && (medicineInfo.dosage.adult || medicineInfo.dosage.pediatric) && (
                <section className="border-t border-border py-4">
                  <h3 className="text-[1.1rem] font-bold">{t("medicine.dosage", { defaultValue: "Dosage" })}</h3>
                  <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[1rem] tabular-nums">
                    {medicineInfo.dosage.adult && (
                      <>
                        <dt className="font-bold">{t("medicine.adults", { defaultValue: "Adults" })}</dt>
                        <dd>
                          {medicineInfo.dosage.adult.min || "As directed"} – {medicineInfo.dosage.adult.max || "As directed"}
                          {medicineInfo.dosage.adult.frequency ? ` · ${medicineInfo.dosage.adult.frequency}` : ""}
                        </dd>
                      </>
                    )}
                    {medicineInfo.dosage.pediatric && (
                      <>
                        <dt className="font-bold">{t("medicine.children", { defaultValue: "Children" })}</dt>
                        <dd>
                          {medicineInfo.dosage.pediatric.min || "Consult doctor"} – {medicineInfo.dosage.pediatric.max || "Consult doctor"}
                          {medicineInfo.dosage.pediatric.frequency ? ` · ${medicineInfo.dosage.pediatric.frequency}` : ""}
                        </dd>
                      </>
                    )}
                  </dl>
                </section>
              )}
              <List title={t("medicine.uses", { defaultValue: "Uses" })} items={medicineInfo.indications} />
              <List title={t("medicine.sideEffects", { defaultValue: "Side Effects" })} items={medicineInfo.sideEffects} />
              <List title={t("medicine.contraindications", { defaultValue: "Contraindications" })} items={medicineInfo.contraindications} warn />
              <List title={t("medicine.warnings", { defaultValue: "Warnings" })} items={medicineInfo.warnings} warn />
            </article>
          )}
        </div>
      )}
    </main>
  );
};

export default MedicineScanner;
