Pod::Spec.new do |s|
  s.name           = 'PdfOcr'
  s.version        = '1.0.0'
  s.summary        = 'Reads text from scanned PDF pages with Apple Vision'
  s.author         = 'My Books'
  s.homepage       = 'https://github.com/CadenAltAcc/CloseTest'
  s.license        = 'MIT'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'PDFKit', 'Vision'
  s.source_files   = '**/*.{h,m,swift}'
end
