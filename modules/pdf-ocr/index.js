import { requireNativeViewManager, requireOptionalNativeModule } from 'expo-modules-core';

const PdfOcr = requireOptionalNativeModule('PdfOcr');

export const PdfPagesView = PdfOcr ? requireNativeViewManager('PdfOcr') : null;
export default PdfOcr;
