#!/bin/bash
cat << 'INNER_EOF' > disabled_tab.txt

            <TabsContent value="disabled_students">
              <Card className="border-none shadow-xl">
                <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <CardTitle className="text-lg font-bold">Disabled Students</CardTitle>
                    <CardDescription>Manage inactive students</CardDescription>
                  </div>
                </CardHeader>
                <CardContent>
                  {isMobile ? (
                    <div className="grid gap-4 mt-2">
                      {disabledStudents.map((s) => (
                        <div key={s.id} className="p-4 rounded-xl border border-slate-100 bg-slate-50 shadow-sm flex flex-col gap-3">
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-bold text-slate-500 border-b border-slate-200 pb-1 mb-1">{s.name}</p>
                              <div className="flex items-center gap-2 mt-1">
                                <p className="text-[10px] font-mono bg-slate-200 px-1.5 py-0.5 rounded text-slate-600">{s.studentCustomId || s.id.substring(0, 8)}</p>
                                <p className="text-xs text-slate-500">{s.phone}</p>
                              </div>
                            </div>
                            <div className="flex flex-col gap-1 items-end">
                              <Badge className="bg-slate-200 text-slate-600 border-none font-bold">Disabled</Badge>
                            </div>
                          </div>
                          
                          <div className="flex justify-end pt-2 border-t border-slate-200 gap-2">
                            {(isAdmin || isStaff) && (
                              <Button 
                                variant="outline" 
                                size="sm" 
                                className="rounded-lg font-bold text-xs h-8 text-success hover:bg-success hover:text-white border-success/20"
                                onClick={() => handleEnableStudent(s)}
                                title="Enable Student"
                              >
                                <UserCheck className="h-3.5 w-3.5 mr-1" /> Restore
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                      {disabledStudents.length === 0 && <div className="text-center p-4 text-slate-400 text-sm">No disabled students found</div>}
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent border-slate-100">
                          <TableHead className="text-xs font-bold uppercase tracking-wider text-slate-400">Name</TableHead>
                          <TableHead className="text-xs font-bold uppercase tracking-wider text-slate-400">Contact</TableHead>
                          <TableHead className="text-xs font-bold uppercase tracking-wider text-slate-400 text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {disabledStudents.map((s) => (
                          <TableRow key={s.id} className="border-slate-50 hover:bg-slate-50/50 transition-colors">
                            <TableCell>
                              <div>
                                <p className="font-bold text-slate-500">{s.name}</p>
                                <p className="text-[10px] text-slate-400 font-mono mt-0.5">ID: {s.studentCustomId || s.id.substring(0, 8)}</p>
                              </div>
                            </TableCell>
                            <TableCell>
                              <p className="text-xs text-slate-500">{s.phone}</p>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end items-center gap-1">
                                {(isAdmin || isStaff) && (
                                  <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="rounded-lg font-bold text-xs h-8 text-success hover:bg-success hover:text-white border-success/20"
                                    onClick={() => handleEnableStudent(s)}
                                    title="Enable Student"
                                  >
                                    <UserCheck className="h-3.5 w-3.5 mr-1" /> Restore
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                        {disabledStudents.length === 0 && (
                          <TableRow>
                            <TableCell colSpan={3} className="text-center py-8 text-slate-400 font-medium">
                              No disabled students found
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
INNER_EOF

sed -i '/<TabsContent value="seats">/e cat disabled_tab.txt' src/components/LibraryAdminDashboard.tsx
