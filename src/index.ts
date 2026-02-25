import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";
import { SupabaseService } from "./supabase-client.js";
import dotenv from "dotenv";

dotenv.config();

let supabaseService: SupabaseService | null = null;
function getSupabaseService(): SupabaseService {
  if (!supabaseService) {
    try {
      supabaseService = new SupabaseService();
    } catch (e) {
      const msg =
        e instanceof Error
          ? e.message
          : "Failed to initialize SupabaseService";
      throw new Error(
        `Supabase configuration error: ${msg}. Defina SUPABASE_URL e SUPABASE_KEY.`
      );
    }
  }
  return supabaseService;
}

const server = new Server(
  {
    name: "supabase-mcp-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "list_tables",
        description: "List all tables in the public schema of the Supabase database",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
      {
        name: "get_schema",
        description: "Get the schema (columns) of a specific table",
        inputSchema: {
          type: "object",
          properties: {
            tableName: {
              type: "string",
              description: "The name of the table",
            },
          },
          required: ["tableName"],
        },
      },
      {
        name: "select_data",
        description: "Select data from a table with optional filters",
        inputSchema: {
          type: "object",
          properties: {
            tableName: {
              type: "string",
              description: "The name of the table to select from",
            },
            columns: {
              type: "string",
              description: "Comma-separated list of columns to select (default: *)",
            },
            filter: {
              type: "object",
              description: "Key-value pairs for filtering (e.g., { status: 'active' })",
            },
            limit: {
              type: "number",
              description: "Number of records to return (default: 10)",
            },
          },
          required: ["tableName"],
        },
      },
      {
        name: "insert_data",
        description: "Insert data into a table",
        inputSchema: {
          type: "object",
          properties: {
            tableName: {
              type: "string",
              description: "The name of the table to insert into",
            },
            data: {
              type: "object",
              description: "The data object to insert",
            },
          },
          required: ["tableName", "data"],
        },
      },
      {
        name: "update_data",
        description: "Update data in a table by ID",
        inputSchema: {
          type: "object",
          properties: {
            tableName: {
              type: "string",
              description: "The name of the table to update",
            },
            id: {
              type: "string",
              description: "The ID of the record to update",
            },
            data: {
              type: "object",
              description: "The data object with updated fields",
            },
            idColumn: {
              type: "string",
              description: "The name of the ID column (default: 'id')",
            },
          },
          required: ["tableName", "id", "data"],
        },
      },
      {
        name: "delete_data",
        description: "Delete data from a table by ID",
        inputSchema: {
          type: "object",
          properties: {
            tableName: {
              type: "string",
              description: "The name of the table to delete from",
            },
            id: {
              type: "string",
              description: "The ID of the record to delete",
            },
            idColumn: {
              type: "string",
              description: "The name of the ID column (default: 'id')",
            },
          },
          required: ["tableName", "id"],
        },
      },
      {
        name: "run_rpc",
        description: "Execute a stored procedure (RPC)",
        inputSchema: {
          type: "object",
          properties: {
            functionName: {
              type: "string",
              description: "The name of the RPC function to execute",
            },
            params: {
              type: "object",
              description: "Arguments to pass to the function",
            },
          },
          required: ["functionName"],
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "list_tables": {
        const svc = getSupabaseService();
        const tables = await svc.listTables();
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(tables, null, 2),
            },
          ],
        };
      }

      case "get_schema": {
        const tableName = String(args?.tableName);
        if (!tableName) throw new Error("tableName is required");
        const svc = getSupabaseService();
        const schema = await svc.getTableSchema(tableName);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(schema, null, 2),
            },
          ],
        };
      }

      case "select_data": {
        const tableName = String(args?.tableName);
        const columns = args?.columns ? String(args?.columns) : "*";
        const filter = args?.filter as Record<string, any> || {};
        const limit = Number(args?.limit) || 10;
        
        if (!tableName) throw new Error("tableName is required");
        
        const svc = getSupabaseService();
        const data = await svc.select(tableName, columns, filter, limit);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(data, null, 2),
            },
          ],
        };
      }

      case "insert_data": {
        const tableName = String(args?.tableName);
        const data = args?.data as Record<string, any>;
        
        if (!tableName || !data) throw new Error("tableName and data are required");
        
        const svc = getSupabaseService();
        const result = await svc.insert(tableName, data);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      }

      case "update_data": {
        const tableName = String(args?.tableName);
        const id = String(args?.id);
        const data = args?.data as Record<string, any>;
        const idColumn = args?.idColumn ? String(args?.idColumn) : "id";
        
        if (!tableName || !id || !data) throw new Error("tableName, id, and data are required");
        
        const svc = getSupabaseService();
        const result = await svc.update(tableName, id, data, idColumn);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      }

      case "delete_data": {
        const tableName = String(args?.tableName);
        const id = String(args?.id);
        const idColumn = args?.idColumn ? String(args?.idColumn) : "id";
        
        if (!tableName || !id) throw new Error("tableName and id are required");
        
        const svc = getSupabaseService();
        const result = await svc.delete(tableName, id, idColumn);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      }
      
      case "run_rpc": {
          const functionName = String(args?.functionName);
          const params = args?.params as Record<string, any> || {};
          
          if (!functionName) throw new Error("functionName is required");
          
          const svc = getSupabaseService();
          const result = await svc.runRpc(functionName, params);
          return {
              content: [
                  {
                      type: "text",
                      text: JSON.stringify(result, null, 2),
                  }
              ]
          }
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return {
      content: [
        {
          type: "text",
          text: `Error executing tool ${name}: ${errorMessage}`,
        },
      ],
      isError: true,
    };
  }
});

const transport = new StdioServerTransport();

async function main() {
  await server.connect(transport);
}

main().catch((error) => {
  console.error("Server error:", error);
  process.exit(1);
});
