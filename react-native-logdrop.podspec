require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "react-native-logdrop"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = "https://github.com/user/react-native-logdrop"
  s.license      = package["license"]
  s.authors      = { "" => "" }
  s.platforms    = { :ios => "13.4" }
  s.source       = { :git => ".git", :tag => "#{s.version}" }

  s.source_files = "ios/**/*.{h,m,mm}"

  install_modules_dependencies(s)
end
