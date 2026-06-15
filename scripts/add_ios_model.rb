require 'xcodeproj'
project_path = 'ios/PocketPal.xcodeproj'
project = Xcodeproj::Project.open(project_path)
target = project.targets.find { |t| t.name == 'PocketPal' }

# Check if it already exists
existing = target.resources_build_phase.files.find { |f| f.file_ref.path == 'qwen2.5-0.5b-instruct-q8_0.gguf' }
if existing
  puts "Already exists"
  exit
end

file_ref = project.main_group.new_file('qwen2.5-0.5b-instruct-q8_0.gguf')
target.add_resources([file_ref])
project.save
puts "Added qwen2.5-0.5b-instruct-q8_0.gguf to project resources."
