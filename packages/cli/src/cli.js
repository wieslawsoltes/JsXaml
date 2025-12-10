#!/usr/bin/env node
/**
 * JsXaml CLI
 * 
 * Commands:
 * - compile: Compile XAML files to JavaScript
 * - doctor: Scan for common issues in the project
 * - build: Build the project
 * - watch: Watch for changes and recompile
 */
import { compileXaml } from "@jsxaml/compiler";
import * as fs from "fs";
import * as path from "path";

// ============================================================================
// CLI Utilities
// ============================================================================

/**
 * Print styled output
 */
const log = {
  info: (msg) => console.log(`\x1b[36mℹ\x1b[0m ${msg}`),
  success: (msg) => console.log(`\x1b[32m✓\x1b[0m ${msg}`),
  warn: (msg) => console.log(`\x1b[33m⚠\x1b[0m ${msg}`),
  error: (msg) => console.log(`\x1b[31m✖\x1b[0m ${msg}`),
  dim: (msg) => console.log(`\x1b[90m${msg}\x1b[0m`),
};

/**
 * Parse command line arguments
 * @param {string[]} args
 * @returns {{ command: string, options: Object, positional: string[] }}
 */
function parseArgs(args) {
  const result = {
    command: args[0] || "help",
    options: {},
    positional: [],
  };

  for (let i = 1; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith("--")) {
      const [key, value] = arg.slice(2).split("=");
      result.options[key] = value ?? true;
    } else if (arg.startsWith("-")) {
      const key = arg.slice(1);
      result.options[key] = true;
    } else {
      result.positional.push(arg);
    }
  }

  return result;
}

/**
 * Find all XAML files in a directory
 * @param {string} dir
 * @param {string[]} [files]
 * @returns {string[]}
 */
function findXamlFiles(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory() && !entry.name.startsWith(".") && entry.name !== "node_modules") {
      findXamlFiles(fullPath, files);
    } else if (entry.isFile() && entry.name.endsWith(".xaml")) {
      files.push(fullPath);
    }
  }
  
  return files;
}

// ============================================================================
// Doctor Command
// ============================================================================

/**
 * Diagnostic issue
 * @typedef {Object} DiagnosticIssue
 * @property {string} severity - "error" | "warning" | "info"
 * @property {string} code - Issue code (e.g., "JSXAML001")
 * @property {string} message - Issue description
 * @property {string} [file] - File path
 * @property {number} [line] - Line number
 * @property {string} [suggestion] - How to fix
 */

/**
 * Run the doctor command to scan for issues
 * @param {Object} options
 * @param {string[]} positional
 */
async function runDoctor(options, positional) {
  const targetDir = positional[0] || process.cwd();
  
  log.info(`Scanning ${targetDir} for issues...`);
  console.log();

  /** @type {DiagnosticIssue[]} */
  const issues = [];

  // Find all XAML files
  const xamlFiles = findXamlFiles(targetDir);
  
  if (xamlFiles.length === 0) {
    log.warn("No XAML files found in the project.");
    return;
  }

  log.dim(`Found ${xamlFiles.length} XAML file(s)`);
  console.log();

  // Check each XAML file
  for (const file of xamlFiles) {
    const fileIssues = await checkXamlFile(file);
    issues.push(...fileIssues);
  }

  // Check project configuration
  const configIssues = checkProjectConfig(targetDir);
  issues.push(...configIssues);

  // Check for common patterns
  const patternIssues = await checkCommonPatterns(targetDir, xamlFiles);
  issues.push(...patternIssues);

  // Report results
  reportDiagnostics(issues);
}

/**
 * Check a single XAML file for issues
 * @param {string} filePath
 * @returns {Promise<DiagnosticIssue[]>}
 */
async function checkXamlFile(filePath) {
  const issues = [];
  
  try {
    const content = fs.readFileSync(filePath, "utf-8");
    const relativePath = path.relative(process.cwd(), filePath);

    // Try to compile the file
    try {
      compileXaml(content, { sourcePath: filePath });
    } catch (e) {
      issues.push({
        severity: "error",
        code: "JSXAML001",
        message: `Compilation error: ${e.message}`,
        file: relativePath,
        suggestion: "Check the XAML syntax and ensure all elements are properly closed.",
      });
    }

    // Check for missing namespace declarations
    const namespaceIssues = checkNamespaces(content, relativePath);
    issues.push(...namespaceIssues);

    // Check for duplicate x:Name attributes
    const nameIssues = checkDuplicateNames(content, relativePath);
    issues.push(...nameIssues);

    // Check for unbound resources
    const resourceIssues = checkUnboundResources(content, relativePath);
    issues.push(...resourceIssues);

    // Check for potential binding issues
    const bindingIssues = checkBindings(content, relativePath);
    issues.push(...bindingIssues);

  } catch (e) {
    issues.push({
      severity: "error",
      code: "JSXAML000",
      message: `Failed to read file: ${e.message}`,
      file: path.relative(process.cwd(), filePath),
    });
  }

  return issues;
}

/**
 * Check namespace declarations
 * @param {string} content
 * @param {string} filePath
 * @returns {DiagnosticIssue[]}
 */
function checkNamespaces(content, filePath) {
  const issues = [];
  
  // Check for missing default namespace
  if (!content.includes('xmlns="')) {
    issues.push({
      severity: "warning",
      code: "JSXAML002",
      message: "Missing default xmlns declaration",
      file: filePath,
      suggestion: 'Add xmlns="urn:controls" to the root element.',
    });
  }

  // Check for x: namespace usage without declaration
  if (content.includes("x:") && !content.includes('xmlns:x="')) {
    issues.push({
      severity: "error",
      code: "JSXAML003",
      message: "Using x: prefix without xmlns:x declaration",
      file: filePath,
      suggestion: 'Add xmlns:x="urn:schemas-jsxaml:xaml" to the root element.',
    });
  }

  // Check for unknown namespace prefixes
  const prefixMatches = content.matchAll(/<(\w+):/g);
  const declaredPrefixes = new Set(
    [...content.matchAll(/xmlns:(\w+)=/g)].map(m => m[1])
  );
  
  for (const match of prefixMatches) {
    const prefix = match[1];
    if (!declaredPrefixes.has(prefix) && prefix !== "xml") {
      issues.push({
        severity: "error",
        code: "JSXAML004",
        message: `Unknown namespace prefix: ${prefix}`,
        file: filePath,
        suggestion: `Add xmlns:${prefix}="..." declaration to the root element.`,
      });
    }
  }

  return issues;
}

/**
 * Check for duplicate x:Name values
 * @param {string} content
 * @param {string} filePath
 * @returns {DiagnosticIssue[]}
 */
function checkDuplicateNames(content, filePath) {
  const issues = [];
  const names = new Map();
  
  // Match x:Name="value" or Name="value"
  const nameMatches = content.matchAll(/(?:x:)?Name="([^"]+)"/g);
  
  for (const match of nameMatches) {
    const name = match[1];
    const line = getLineNumber(content, match.index);
    
    if (names.has(name)) {
      issues.push({
        severity: "error",
        code: "JSXAML005",
        message: `Duplicate Name: "${name}" (first defined on line ${names.get(name)})`,
        file: filePath,
        line,
        suggestion: "Each element must have a unique Name value.",
      });
    } else {
      names.set(name, line);
    }
  }

  return issues;
}

/**
 * Check for potentially unbound resources
 * @param {string} content
 * @param {string} filePath
 * @returns {DiagnosticIssue[]}
 */
function checkUnboundResources(content, filePath) {
  const issues = [];
  
  // Find resource references
  const staticRefs = [...content.matchAll(/\{StaticResource\s+(\w+)\}/g)];
  const dynamicRefs = [...content.matchAll(/\{DynamicResource\s+(\w+)\}/g)];
  
  // Find resource definitions
  const resourceDefs = new Set(
    [...content.matchAll(/x:Key="([^"]+)"/g)].map(m => m[1])
  );

  // Check static resources
  for (const match of staticRefs) {
    const key = match[1];
    const line = getLineNumber(content, match.index);
    
    if (!resourceDefs.has(key)) {
      issues.push({
        severity: "warning",
        code: "JSXAML006",
        message: `StaticResource "${key}" not found in this file`,
        file: filePath,
        line,
        suggestion: "Ensure the resource is defined in this file, App.xaml, or a merged dictionary.",
      });
    }
  }

  // Check dynamic resources
  for (const match of dynamicRefs) {
    const key = match[1];
    const line = getLineNumber(content, match.index);
    
    if (!resourceDefs.has(key)) {
      issues.push({
        severity: "info",
        code: "JSXAML007",
        message: `DynamicResource "${key}" not found in this file`,
        file: filePath,
        line,
        suggestion: "This may be resolved at runtime from parent resources or themes.",
      });
    }
  }

  return issues;
}

/**
 * Check for potential binding issues
 * @param {string} content
 * @param {string} filePath
 * @returns {DiagnosticIssue[]}
 */
function checkBindings(content, filePath) {
  const issues = [];
  
  // Find bindings
  const bindings = [...content.matchAll(/\{Binding\s+([^}]*)\}/g)];
  
  for (const match of bindings) {
    const bindingContent = match[1].trim();
    const line = getLineNumber(content, match.index);
    
    // Check for empty binding path
    if (!bindingContent || bindingContent === "." || !bindingContent.includes("Path") && !/^\w+/.test(bindingContent)) {
      // Empty binding or just "." is valid (binds to DataContext itself)
      continue;
    }
    
    // Check for suspicious patterns
    if (bindingContent.includes("..")) {
      issues.push({
        severity: "warning",
        code: "JSXAML008",
        message: "Binding path contains '..' which may indicate a typo",
        file: filePath,
        line,
        suggestion: "Check the binding path for typos.",
      });
    }

    // Check for Mode without matching source
    if (bindingContent.includes("Mode=TwoWay") && !bindingContent.includes("Path")) {
      issues.push({
        severity: "warning",
        code: "JSXAML009",
        message: "TwoWay binding without explicit Path",
        file: filePath,
        line,
        suggestion: "Specify an explicit Path for TwoWay bindings.",
      });
    }
  }

  return issues;
}

/**
 * Check project configuration
 * @param {string} targetDir
 * @returns {DiagnosticIssue[]}
 */
function checkProjectConfig(targetDir) {
  const issues = [];
  
  // Check for package.json
  const packageJsonPath = path.join(targetDir, "package.json");
  if (fs.existsSync(packageJsonPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(packageJsonPath, "utf-8"));
      
      // Check for jsxaml dependencies
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };
      
      if (!deps["@jsxaml/runtime"]) {
        issues.push({
          severity: "warning",
          code: "JSXAML010",
          message: "@jsxaml/runtime is not listed as a dependency",
          file: "package.json",
          suggestion: "Run: npm install @jsxaml/runtime",
        });
      }
      
      if (!deps["@jsxaml/compiler"]) {
        issues.push({
          severity: "warning",
          code: "JSXAML011",
          message: "@jsxaml/compiler is not listed as a dev dependency",
          file: "package.json",
          suggestion: "Run: npm install -D @jsxaml/compiler",
        });
      }
    } catch (e) {
      issues.push({
        severity: "error",
        code: "JSXAML012",
        message: `Failed to parse package.json: ${e.message}`,
        file: "package.json",
      });
    }
  } else {
    issues.push({
      severity: "info",
      code: "JSXAML013",
      message: "No package.json found",
      suggestion: "Run: npm init to create a package.json file.",
    });
  }

  return issues;
}

/**
 * Check for common patterns that might cause issues
 * @param {string} targetDir
 * @param {string[]} xamlFiles
 * @returns {Promise<DiagnosticIssue[]>}
 */
async function checkCommonPatterns(targetDir, xamlFiles) {
  const issues = [];

  // Check for App.xaml
  const hasAppXaml = xamlFiles.some(f => f.endsWith("App.xaml"));
  if (!hasAppXaml && xamlFiles.length > 1) {
    issues.push({
      severity: "info",
      code: "JSXAML014",
      message: "No App.xaml found",
      suggestion: "Consider creating App.xaml for shared resources and styles.",
    });
  }

  // Check for very large XAML files
  for (const file of xamlFiles) {
    const stats = fs.statSync(file);
    if (stats.size > 50000) { // 50KB
      issues.push({
        severity: "warning",
        code: "JSXAML015",
        message: "Large XAML file detected",
        file: path.relative(process.cwd(), file),
        suggestion: "Consider splitting into smaller components or using UserControls.",
      });
    }
  }

  return issues;
}

/**
 * Get line number from character index
 * @param {string} content
 * @param {number} index
 * @returns {number}
 */
function getLineNumber(content, index) {
  return content.slice(0, index).split("\n").length;
}

/**
 * Report diagnostics
 * @param {DiagnosticIssue[]} issues
 */
function reportDiagnostics(issues) {
  const errors = issues.filter(i => i.severity === "error");
  const warnings = issues.filter(i => i.severity === "warning");
  const infos = issues.filter(i => i.severity === "info");

  if (issues.length === 0) {
    log.success("No issues found!");
    return;
  }

  // Group by file
  const byFile = new Map();
  for (const issue of issues) {
    const file = issue.file || "(project)";
    if (!byFile.has(file)) {
      byFile.set(file, []);
    }
    byFile.get(file).push(issue);
  }

  // Print issues grouped by file
  for (const [file, fileIssues] of byFile) {
    console.log(`\x1b[1m${file}\x1b[0m`);
    
    for (const issue of fileIssues) {
      const lineInfo = issue.line ? `:${issue.line}` : "";
      const prefix = issue.severity === "error" ? "\x1b[31m✖" :
                     issue.severity === "warning" ? "\x1b[33m⚠" : "\x1b[36mℹ";
      
      console.log(`  ${prefix}\x1b[0m ${issue.code}: ${issue.message}${lineInfo ? ` (line ${issue.line})` : ""}`);
      
      if (issue.suggestion) {
        log.dim(`    → ${issue.suggestion}`);
      }
    }
    console.log();
  }

  // Summary
  console.log("─".repeat(50));
  const summary = [];
  if (errors.length > 0) summary.push(`\x1b[31m${errors.length} error(s)\x1b[0m`);
  if (warnings.length > 0) summary.push(`\x1b[33m${warnings.length} warning(s)\x1b[0m`);
  if (infos.length > 0) summary.push(`\x1b[36m${infos.length} info(s)\x1b[0m`);
  
  console.log(`Found ${summary.join(", ")}`);
  
  if (errors.length > 0) {
    process.exitCode = 1;
  }
}

// ============================================================================
// Compile Command
// ============================================================================

/**
 * Run the compile command
 * @param {Object} options
 * @param {string[]} positional
 */
async function runCompile(options, positional) {
  const targetPath = positional[0];
  
  if (!targetPath) {
    log.error("No input file or directory specified");
    console.log("Usage: jsxaml compile <file.xaml|directory> [options]");
    process.exitCode = 1;
    return;
  }

  const outDir = options.out || options.o || "./dist";
  
  try {
    const stats = fs.statSync(targetPath);
    const files = stats.isDirectory() 
      ? findXamlFiles(targetPath)
      : [targetPath];

    if (files.length === 0) {
      log.warn("No XAML files found");
      return;
    }

    log.info(`Compiling ${files.length} file(s)...`);
    
    let successCount = 0;
    let errorCount = 0;

    for (const file of files) {
      try {
        const content = fs.readFileSync(file, "utf-8");
        const result = compileXaml(content, { sourcePath: file });
        
        // Determine output path
        const relativePath = path.relative(process.cwd(), file);
        const outputPath = path.join(outDir, relativePath.replace(/\.xaml$/, ".js"));
        
        // Ensure directory exists
        fs.mkdirSync(path.dirname(outputPath), { recursive: true });
        
        // Write output
        fs.writeFileSync(outputPath, result.code);
        
        successCount++;
        log.success(`${relativePath} → ${outputPath}`);
      } catch (e) {
        errorCount++;
        log.error(`${file}: ${e.message}`);
      }
    }

    console.log();
    log.info(`Compiled ${successCount} file(s), ${errorCount} error(s)`);
    
    if (errorCount > 0) {
      process.exitCode = 1;
    }
  } catch (e) {
    log.error(`Failed: ${e.message}`);
    process.exitCode = 1;
  }
}

// ============================================================================
// Watch Command
// ============================================================================

/**
 * Run the watch command
 * @param {Object} options
 * @param {string[]} positional
 */
async function runWatch(options, positional) {
  const targetPath = positional[0] || ".";
  const outDir = options.out || options.o || "./dist";

  log.info(`Watching ${targetPath} for changes...`);
  log.dim("Press Ctrl+C to stop");
  console.log();

  // Initial compile
  await runCompile(options, positional);

  // Watch for changes
  const debounceMap = new Map();
  
  fs.watch(targetPath, { recursive: true }, (eventType, filename) => {
    if (!filename || !filename.endsWith(".xaml")) return;
    
    // Debounce
    const key = filename;
    if (debounceMap.has(key)) {
      clearTimeout(debounceMap.get(key));
    }
    
    debounceMap.set(key, setTimeout(async () => {
      debounceMap.delete(key);
      const filePath = path.join(targetPath, filename);
      
      if (fs.existsSync(filePath)) {
        log.info(`Change detected: ${filename}`);
        
        try {
          const content = fs.readFileSync(filePath, "utf-8");
          const result = compileXaml(content, { sourcePath: filePath });
          
          const outputPath = path.join(outDir, filename.replace(/\.xaml$/, ".js"));
          fs.mkdirSync(path.dirname(outputPath), { recursive: true });
          fs.writeFileSync(outputPath, result.code);
          
          log.success(`Compiled ${filename}`);
        } catch (e) {
          log.error(`${filename}: ${e.message}`);
        }
      }
    }, 100));
  });
}

// ============================================================================
// Help Command
// ============================================================================

/**
 * Show help
 */
function showHelp() {
  console.log(`
\x1b[1mJsXaml CLI\x1b[0m

Usage: jsxaml <command> [options]

Commands:
  \x1b[36mcompile\x1b[0m <file|dir>   Compile XAML files to JavaScript
  \x1b[36mdoctor\x1b[0m [dir]         Scan for common issues
  \x1b[36mwatch\x1b[0m [dir]          Watch for changes and recompile
  \x1b[36mhelp\x1b[0m                 Show this help message

Options:
  --out, -o <dir>        Output directory (default: ./dist)
  --verbose              Show verbose output

Examples:
  jsxaml compile src/MainWindow.xaml
  jsxaml compile src/ --out dist/
  jsxaml doctor
  jsxaml watch src/ --out dist/
`);
}

// ============================================================================
// Main Entry Point
// ============================================================================

async function main() {
  const args = process.argv.slice(2);
  const { command, options, positional } = parseArgs(args);

  switch (command) {
    case "compile":
      await runCompile(options, positional);
      break;
    case "doctor":
      await runDoctor(options, positional);
      break;
    case "watch":
      await runWatch(options, positional);
      break;
    case "help":
    case "--help":
    case "-h":
      showHelp();
      break;
    case "version":
    case "--version":
    case "-v":
      console.log("jsxaml-cli 0.0.1");
      break;
    default:
      log.error(`Unknown command: ${command}`);
      showHelp();
      process.exitCode = 1;
  }
}

main().catch((e) => {
  log.error(e.message);
  process.exitCode = 1;
});
